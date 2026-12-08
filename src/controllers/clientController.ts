import { Request, Response } from 'express';
import mongoose from 'mongoose';
import cloudinary from '../config/cloudinary';
import User, { ClientAccess, ClientStatus, IUser } from '../models/User';
import Quotation from '../models/Quotation';
import ClientFile from '../models/ClientFile';
import ActivityLog from '../models/ActivityLog';
import Tour from '../models/Tour';
import Place from '../models/Place';
import { logActivity } from '../utils/activity';

interface AuthRequest extends Request {
  user?: IUser;
}

const ACCESS: ClientAccess[] = ['quotation', 'full'];
const STATUSES: ClientStatus[] = ['active', 'inactive', 'suspended'];
const USERNAME = /^[a-z0-9._-]{3,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** A client as the admin panel sees it: never the password hash. */
const clientView = (c: any) => ({
  _id: c._id,
  name: c.name,
  email: c.email,
  phone: c.phone ?? '',
  username: c.username ?? '',
  companyName: c.companyName ?? '',
  access: c.access,
  status: c.status,
  logo: c.brand?.logo ?? '',
  address: c.brand?.address ?? '',
  brand: c.brand,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

/** Checks the registration / edit form; returns an error message or null. */
async function validateClient(body: any, existingId?: mongoose.Types.ObjectId) {
  const email = str(body.email).toLowerCase();
  const username = str(body.username).toLowerCase();
  if (!str(body.companyName)) return 'Company name is required';
  if (!str(body.name)) return 'Contact person is required';
  if (!EMAIL.test(email)) return 'A valid email address is required';
  if (username && !USERNAME.test(username)) return 'Username must be 3–30 characters: letters, numbers, dot, dash or underscore';
  if (body.access !== undefined && !ACCESS.includes(body.access)) return 'Access type must be "quotation" or "full"';
  if (body.status !== undefined && !STATUSES.includes(body.status)) return 'Invalid account status';
  const notSelf = existingId ? { _id: { $ne: existingId } } : {};
  if (await User.exists({ email, ...notSelf })) return 'Another account already uses this email address';
  if (username && (await User.exists({ username, ...notSelf }))) return 'This username is already taken';
  return null;
}

/** Quotation counts by status, file counts and last activity for each client id. */
async function statsFor(ids: mongoose.Types.ObjectId[]) {
  const [quotes, files, activity, tours, places] = await Promise.all([
    Quotation.aggregate([
      { $match: { owner: { $in: ids } } },
      { $group: { _id: { owner: '$owner', status: '$status' }, n: { $sum: 1 }, last: { $max: '$updatedAt' } } },
    ]),
    ClientFile.aggregate([
      { $match: { owner: { $in: ids } } },
      { $group: { _id: { owner: '$owner', kind: '$kind' }, n: { $sum: 1 } } },
    ]),
    ActivityLog.aggregate([
      { $match: { client: { $in: ids } } },
      { $group: { _id: '$client', last: { $max: '$createdAt' } } },
    ]),
    Tour.aggregate([{ $match: { owner: { $in: ids } } }, { $group: { _id: '$owner', n: { $sum: 1 } } }]),
    Place.aggregate([{ $match: { owner: { $in: ids } } }, { $group: { _id: '$owner', n: { $sum: 1 } } }]),
  ]);
  const out = new Map<string, any>();
  const get = (id: string) => {
    if (!out.has(id)) out.set(id, { total: 0, draft: 0, sent: 0, confirmed: 0, cancelled: 0, images: 0, documents: 0, tours: 0, places: 0, lastActivity: null });
    return out.get(id);
  };
  quotes.forEach((r) => { const s = get(String(r._id.owner)); s[r._id.status] = r.n; s.total += r.n; });
  files.forEach((r) => { get(String(r._id.owner))[r._id.kind === 'image' ? 'images' : 'documents'] = r.n; });
  activity.forEach((r) => { get(String(r._id)).lastActivity = r.last; });
  tours.forEach((r) => { get(String(r._id)).tours = r.n; });
  places.forEach((r) => { get(String(r._id)).places = r.n; });
  return (id: mongoose.Types.ObjectId) => get(String(id));
}

/* ---------------------------------------------------------------- super admin */

export const getClients = async (req: Request, res: Response): Promise<void> => {
  try {
    const query: any = { role: 'client' };
    const { search, status, access } = req.query;
    if (typeof status === 'string' && STATUSES.includes(status as ClientStatus)) query.status = status;
    if (typeof access === 'string' && ACCESS.includes(access as ClientAccess)) query.access = access;
    if (typeof search === 'string' && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ companyName: rx }, { name: rx }, { email: rx }, { username: rx }, { phone: rx }];
    }
    const clients = await User.find(query).select('-password').sort({ createdAt: -1 }).lean();
    const stats = await statsFor(clients.map((c) => c._id as mongoose.Types.ObjectId));
    res.json({ success: true, data: clients.map((c) => ({ ...clientView(c), stats: stats(c._id as mongoose.Types.ObjectId) })) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getClient = async (req: Request, res: Response): Promise<void> => {
  try {
    const client = await User.findOne({ _id: req.params.id, role: 'client' }).select('-password').lean();
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    const stats = await statsFor([client._id as mongoose.Types.ObjectId]);
    res.json({ success: true, data: { ...clientView(client), stats: stats(client._id as mongoose.Types.ObjectId) } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createClient = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const b = req.body ?? {};
    const problem = await validateClient(b);
    if (problem) {
      res.status(400).json({ success: false, message: problem });
      return;
    }
    if (str(b.password).length < MIN_PASSWORD) {
      res.status(400).json({ success: false, message: `Password must be at least ${MIN_PASSWORD} characters` });
      return;
    }
    const companyName = str(b.companyName);
    const client = await User.create({
      role: 'client',
      name: str(b.name),
      email: str(b.email).toLowerCase(),
      phone: str(b.phone),
      username: str(b.username).toLowerCase() || undefined,
      password: str(b.password),
      companyName,
      access: b.access ?? 'quotation',
      status: b.status ?? 'active',
      // The quotation PDF prints these until the client changes their branding.
      brand: { companyName, logo: str(b.logo), address: str(b.address), phone: str(b.phone), email: str(b.email).toLowerCase() },
    });
    await logActivity({ client: client._id, user: req.user?._id, action: 'Account created', details: `Access: ${client.access === 'full' ? 'Full website + quotation' : 'Quotation only'}` });
    res.status(201).json({ success: true, data: clientView(client.toObject()) });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateClient = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const client = await User.findOne({ _id: req.params.id, role: 'client' });
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    const b = req.body ?? {};
    const problem = await validateClient(b, client._id as mongoose.Types.ObjectId);
    if (problem) {
      res.status(400).json({ success: false, message: problem });
      return;
    }
    const before = { access: client.access, status: client.status };
    client.name = str(b.name);
    client.email = str(b.email).toLowerCase();
    client.phone = str(b.phone);
    client.username = str(b.username).toLowerCase() || undefined;
    client.companyName = str(b.companyName);
    if (b.access) client.access = b.access;
    if (b.status) client.status = b.status;
    client.brand.logo = str(b.logo);
    client.brand.address = str(b.address);
    if (!client.brand.companyName) client.brand.companyName = client.companyName;
    await client.save();

    const changes = [
      before.access !== client.access && `access → ${client.access === 'full' ? 'Full website + quotation' : 'Quotation only'}`,
      before.status !== client.status && `status → ${client.status}`,
    ].filter(Boolean);
    await logActivity({ client: client._id, user: req.user?._id, action: 'Account updated by admin', details: changes.join(', ') });
    res.json({ success: true, data: clientView(client.toObject()) });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/** Activate, deactivate or suspend; takes effect on the client's very next request. */
export const setClientStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.body ?? {};
    if (!STATUSES.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid account status' });
      return;
    }
    const client = await User.findOneAndUpdate({ _id: req.params.id, role: 'client' }, { status }, { new: true }).select('-password').lean();
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    await logActivity({ client: client._id as mongoose.Types.ObjectId, user: req.user?._id, action: `Account ${status === 'active' ? 'activated' : status}` });
    res.json({ success: true, data: clientView(client) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Sets a new password; every session the client had open is signed out. */
export const resetClientPassword = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const password = str(req.body?.password);
    if (password.length < MIN_PASSWORD) {
      res.status(400).json({ success: false, message: `Password must be at least ${MIN_PASSWORD} characters` });
      return;
    }
    const client = await User.findOne({ _id: req.params.id, role: 'client' });
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    client.password = password;
    await client.save();
    await logActivity({ client: client._id, user: req.user?._id, action: 'Password reset by admin' });
    res.json({ success: true, data: null, message: 'Password reset' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Removes the client with all their quotations, tours, places, files and activity. */
export const deleteClient = async (req: Request, res: Response): Promise<void> => {
  try {
    const client = await User.findOne({ _id: req.params.id, role: 'client' });
    if (!client) {
      res.status(404).json({ success: false, message: 'Client not found' });
      return;
    }
    const files = await ClientFile.find({ owner: client._id }).select('publicId resourceType deliveryType').lean();
    // Best effort: a file that cannot be removed from storage must not block the deletion.
    await Promise.allSettled(files.map((f) => cloudinary.uploader.destroy(f.publicId, { resource_type: f.resourceType, type: f.deliveryType })));
    await Promise.all([
      Quotation.deleteMany({ owner: client._id }),
      Tour.deleteMany({ owner: client._id }),
      Place.deleteMany({ owner: client._id }),
      ClientFile.deleteMany({ owner: client._id }),
      ActivityLog.deleteMany({ client: client._id }),
    ]);
    await client.deleteOne();
    res.json({ success: true, data: null, message: 'Client deleted' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/* ---------------------------------------------------------------- client self-service */

const BRAND_TEXT = ['companyName', 'logo', 'website', 'phone', 'email', 'address', 'primaryColor', 'accentColor', 'aboutTitle', 'aboutText', 'aboutImage'] as const;
const BANK_TEXT = ['accountName', 'accountNumber', 'bankName', 'branch', 'ifsc', 'upiId', 'qrImage'] as const;
const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6})?$/i;

/** The signed-in client's own account and branding. */
export const getMyAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await User.findById(req.user?._id).select('-password').lean();
  res.json({ success: true, data: clientView(client) });
};

/** The signed-in client edits the company details printed on their quotations. */
export const updateMyBrand = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const client = await User.findById(req.user?._id);
    if (!client) {
      res.status(404).json({ success: false, message: 'Account not found' });
      return;
    }
    const b = req.body ?? {};
    for (const k of BRAND_TEXT) if (b[k] !== undefined) (client.brand as any)[k] = str(b[k]);
    for (const k of BANK_TEXT) if (b.bank?.[k] !== undefined) (client.brand.bank as any)[k] = str(b.bank[k]);
    if (!COLOR.test(client.brand.primaryColor) || !COLOR.test(client.brand.accentColor)) {
      res.status(400).json({ success: false, message: 'Colours must be hex values such as #1e4d8c' });
      return;
    }
    await client.save();
    await logActivity({ client: client._id, user: client._id, action: 'Updated company branding' });
    res.json({ success: true, data: clientView(client.toObject()) });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export default { getClients, getClient, createClient, updateClient, setClientStatus, resetClientPassword, deleteClient, getMyAccount, updateMyBrand };
