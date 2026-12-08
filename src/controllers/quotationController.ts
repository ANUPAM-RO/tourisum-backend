import crypto from 'crypto';
import { Request, Response } from 'express';
import Quotation from '../models/Quotation';
import ClientFile from '../models/ClientFile';
import ActivityLog from '../models/ActivityLog';
import { IUser } from '../models/User';
import { brandedSettings } from '../utils/clientBrand';
import { accessFilter, listFilter, ownerId } from '../utils/scope';
import { logActivity } from '../utils/activity';

type AuthRequest = Request & { user?: IUser };

const STATUSES = ['draft', 'sent', 'confirmed', 'cancelled'];

/** Fields the admin form may set. Anything else in the body (ids, tokens, numbers) is ignored. */
const EDITABLE_FIELDS = [
  'status', 'tour', 'title', 'tagline', 'route', 'coverImage', 'durationDays', 'durationNights', 'hotelCategory',
  'price', 'priceLabel', 'totalPrice', 'priceNote', 'guest', 'vehicle', 'intro', 'days', 'hotels', 'sights',
  'inclusions', 'exclusions', 'paymentPolicy', 'cancellationPolicy', 'terms', 'guidelines', 'sections',
] as const;

const pick = (body: any) => {
  const data: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) if (body[field] !== undefined) data[field] = body[field];
  if (data.tour === '') data.tour = null;
  return data;
};

const newToken = () => crypto.randomBytes(18).toString('base64url');

/**
 * Next number after the most recent numbered quote, so deleting a quote never reuses its number.
 * Named quotes such as the seeded "Q-DEMO" are skipped.
 */
async function nextQuoteNumber() {
  const last = await Quotation.findOne({ quoteNumber: /^Q-\d+$/ }).sort({ createdAt: -1 }).select('quoteNumber').lean();
  const n = last ? parseInt(last.quoteNumber.replace(/\D/g, ''), 10) || 0 : 0;
  for (let i = n + 1; ; i++) {
    const quoteNumber = `Q-${String(i).padStart(4, '0')}`;
    if (!(await Quotation.exists({ quoteNumber }))) return quoteNumber;
  }
}

/**
 * A client sees only their own quotations; the super admin sees all, or one client's with ?client=.
 * Filters: status, search (number, trip, guest, phone), from / to (created date, YYYY-MM-DD).
 */
export const getQuotations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, search, from, to } = req.query;
    const query: any = { ...listFilter(req) };
    if (typeof status === 'string' && STATUSES.includes(status)) query.status = status;
    if (typeof search === 'string' && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ quoteNumber: rx }, { title: rx }, { 'guest.name': rx }, { 'guest.phone': rx }];
    }
    const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00.000Z`) : null);
    const fromDate = day(from);
    const toDate = day(to);
    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) query.createdAt.$gte = fromDate;
      if (toDate) query.createdAt.$lt = new Date(toDate.getTime() + 24 * 60 * 60 * 1000);
    }
    const quotations = await Quotation.find(query)
      .select('owner quoteNumber shareToken status title route coverImage durationDays durationNights price priceLabel totalPrice guest updatedAt createdAt')
      .populate(req.user?.role === 'admin' ? { path: 'owner', select: 'name companyName' } : [])
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: quotations });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Every photo already used in a quotation (cover, intro, days, hotels, vehicle, sights), newest
 * quotation first, labelled with where it was used, so it can be picked again for another guest.
 */
export const getQuotationImages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Only this account's quotations: a client never sees another client's photos.
    const quotations = await Quotation.find(req.user?.role === 'client' ? { owner: req.user._id } : { owner: null })
      .select('quoteNumber title guest.name coverImage intro.image days.title days.images hotels.name hotels.image vehicle.name vehicle.image sights.name sights.image')
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    const seen = new Set<string>();
    const images: { url: string; label: string; source: string; quoteNumber: string; quoteTitle: string }[] = [];
    for (const q of quotations) {
      const add = (url: string | undefined, label: string, source: string) => {
        const u = url?.trim();
        if (!u || seen.has(u)) return;
        seen.add(u);
        images.push({ url: u, label, source, quoteNumber: q.quoteNumber, quoteTitle: q.title });
      };
      add(q.coverImage, q.title, 'Cover');
      add(q.intro?.image, q.title, 'Intro');
      (q.days ?? []).forEach((d, i) => (d.images ?? []).forEach((img) => add(img, d.title || `Day ${i + 1}`, 'Day')));
      (q.hotels ?? []).forEach((h) => add(h.image, h.name, 'Hotel'));
      add(q.vehicle?.image, q.vehicle?.name || 'Vehicle', 'Vehicle');
      (q.sights ?? []).forEach((s) => add(s.image, s.name, 'Sight'));
    }
    res.json({ success: true, data: images });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getQuotation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findOne({ _id: req.params.id, ...accessFilter(req) }).lean();
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    res.json({ success: true, data: quotation });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Public: the customer-facing quotation behind an unguessable share link, with the
 * company branding it is printed with, so the page needs only one request.
 */
export const getSharedQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findOne({ shareToken: req.params.token }).select('-tour').lean();
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    // Printed with the owning client's company details when a client made it.
    const { owner, ...publicQuotation } = quotation as any;
    res.json({ success: true, data: { quotation: publicQuotation, settings: await brandedSettings(owner) } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createQuotation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = pick(req.body);
    if (!String(data.title ?? '').trim()) {
      res.status(400).json({ success: false, message: 'Trip title is required' });
      return;
    }
    const quotation = await Quotation.create({ ...data, owner: ownerId(req), quoteNumber: await nextQuoteNumber(), shareToken: newToken() });
    await logActivity({ client: quotation.owner, user: req.user?._id, action: 'Created quotation', details: `${quotation.quoteNumber} · ${quotation.title}`, quotation: quotation._id });
    res.status(201).json({ success: true, data: quotation });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateQuotation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findOne({ _id: req.params.id, ...accessFilter(req) });
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    const before = quotation.status;
    quotation.set(pick(req.body));
    await quotation.save();
    await logActivity({
      client: quotation.owner, user: req.user?._id, quotation: quotation._id,
      action: before !== quotation.status ? `Marked quotation ${quotation.status}` : 'Edited quotation',
      details: `${quotation.quoteNumber} · ${quotation.title}`,
    });
    res.json({ success: true, data: quotation });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/** Copy of a quotation with a new number and share link, as a draft — for quoting the same trip to another guest. */
export const duplicateQuotation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const source = await Quotation.findOne({ _id: req.params.id, ...accessFilter(req) }).lean();
    if (!source) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    const { _id, quoteNumber, shareToken, createdAt, updatedAt, ...rest } = source as any;
    const copy = await Quotation.create({
      ...rest,
      status: 'draft',
      quoteNumber: await nextQuoteNumber(),
      shareToken: newToken(),
    });
    await logActivity({ client: copy.owner, user: req.user?._id, quotation: copy._id, action: 'Duplicated quotation', details: `${source.quoteNumber} → ${copy.quoteNumber}` });
    res.status(201).json({ success: true, data: copy });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteQuotation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findOneAndDelete({ _id: req.params.id, ...accessFilter(req) });
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    // Its files stay in the owner's library, no longer attached to a quotation.
    await ClientFile.updateMany({ quotation: quotation._id }, { quotation: null });
    await logActivity({ client: quotation.owner, user: req.user?._id, action: 'Deleted quotation', details: `${quotation.quoteNumber} · ${quotation.title}` });
    res.json({ success: true, data: null });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
