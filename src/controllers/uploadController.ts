import crypto from 'crypto';
import path from 'path';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import cloudinary from '../config/cloudinary';
import Quotation from '../models/Quotation';
import ClientFile from '../models/ClientFile';
import { IUser } from '../models/User';
import { accessFilter, listFilter, ownerId } from '../utils/scope';
import { logActivity } from '../utils/activity';

type AuthRequest = Request & { user?: IUser };

const isStaff = (req: AuthRequest) => req.user?.role === 'admin' || req.user?.role === 'client';

/**
 * Where an upload belongs. With ?quotation=<id> (one the caller may open) the file is attached to
 * that quotation and owned by its owner, so the admin's uploads to a client's quotation land in that
 * client's library. Otherwise it belongs to the caller. Returns null if the quotation is not theirs.
 */
async function uploadTarget(req: AuthRequest) {
  const qid = req.query.quotation;
  if (typeof qid === 'string' && qid) {
    if (!mongoose.isValidObjectId(qid)) return null;
    const q = await Quotation.findOne({ _id: qid, ...accessFilter(req) }).select('owner').lean();
    if (!q) return null;
    return { owner: (q.owner as mongoose.Types.ObjectId | null) ?? null, quotation: q._id as mongoose.Types.ObjectId };
  }
  return { owner: ownerId(req), quotation: null };
}

const CLIENT_FOLDER = 'tourism/clients/';

/** Client files live under tourism/clients/<clientId>/quotations/<quotationId|general>/. */
function folderFor(owner: mongoose.Types.ObjectId | null, quotation: mongoose.Types.ObjectId | null, sub: 'images' | 'documents') {
  if (!owner) return sub === 'images' ? 'tourism' : 'tourism/documents';
  return `tourism/clients/${owner}/quotations/${quotation ?? 'general'}/${sub}`;
}

function streamUpload(buffer: Buffer, options: Record<string, unknown>): Promise<any> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(options, (error, result) => (error ? reject(error) : resolve(result))).end(buffer);
  });
}

/** Uploads images; staff uploads are recorded in the owner's file library. */
async function storeImages(req: AuthRequest, files: Express.Multer.File[]) {
  const target = isStaff(req) ? await uploadTarget(req) : { owner: null, quotation: null };
  if (!target) return null;
  const results = await Promise.all(files.map((f) => streamUpload(f.buffer, { folder: folderFor(target.owner, target.quotation, 'images'), resource_type: 'image' })));
  if (isStaff(req)) {
    await ClientFile.insertMany(results.map((r, i) => ({
      owner: target.owner, quotation: target.quotation, kind: 'image', name: files[i].originalname,
      url: r.secure_url, publicId: r.public_id, resourceType: 'image', deliveryType: 'upload',
      fileType: files[i].mimetype, bytes: r.bytes ?? files[i].size, uploadedBy: req.user?._id,
    })));
    if (target.owner) await logActivity({ client: target.owner, user: req.user?._id, quotation: target.quotation, action: `Uploaded ${files.length} image${files.length > 1 ? 's' : ''}` });
  }
  return results.map((r) => ({ url: r.secure_url as string, publicId: r.public_id as string }));
}

export const uploadImage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No file uploaded' });
      return;
    }
    const stored = await storeImages(req, [req.file]);
    if (!stored) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    res.json({ success: true, data: stored[0] });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const uploadMultipleImages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.files || !Array.isArray(req.files) || !req.files.length) {
      res.status(400).json({ success: false, message: 'No files uploaded' });
      return;
    }
    const stored = await storeImages(req, req.files as Express.Multer.File[]);
    if (!stored) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    res.json({ success: true, data: stored });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Supporting documents (PDF, Word, Excel…), stored privately: downloadable only through downloadFile. */
export const uploadDocuments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) {
      res.status(400).json({ success: false, message: 'No files uploaded' });
      return;
    }
    const target = await uploadTarget(req);
    if (!target) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    const folder = folderFor(target.owner, target.quotation, 'documents');
    const results = await Promise.all(files.map((f) => streamUpload(f.buffer, {
      folder,
      resource_type: 'raw',
      type: 'authenticated',
      // Raw files keep their extension in the id so they download with the right type.
      public_id: `${crypto.randomBytes(12).toString('hex')}${path.extname(f.originalname).toLowerCase()}`,
    })));
    const docs = await ClientFile.insertMany(results.map((r, i) => ({
      owner: target.owner, quotation: target.quotation, kind: 'document', name: files[i].originalname,
      url: r.secure_url, publicId: r.public_id, resourceType: 'raw', deliveryType: 'authenticated',
      fileType: files[i].mimetype, bytes: r.bytes ?? files[i].size, uploadedBy: req.user?._id,
    })));
    if (target.owner) await logActivity({ client: target.owner, user: req.user?._id, quotation: target.quotation, action: `Uploaded ${files.length} document${files.length > 1 ? 's' : ''}`, details: files.map((f) => f.originalname).join(', ') });
    res.json({ success: true, data: docs.map(fileView) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** A file as the dashboard sees it: a private document's stored URL is never sent. */
const fileView = (f: any) => ({
  _id: f._id,
  kind: f.kind,
  name: f.name,
  url: f.kind === 'image' ? f.url : null,
  fileType: f.fileType,
  bytes: f.bytes,
  quotation: f.quotation,
  owner: f.owner,
  createdAt: f.createdAt,
});

/**
 * The signed-in account's files (a client: only their own). Filters: kind=image|document,
 * quotation=<id>, search (file name). The super admin may add ?client=<id> or ?client=own.
 */
export const listFiles = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const query: any = { ...listFilter(req) };
    const { kind, quotation, search } = req.query;
    if (kind === 'image' || kind === 'document') query.kind = kind;
    if (typeof quotation === 'string' && mongoose.isValidObjectId(quotation)) query.quotation = quotation;
    if (typeof search === 'string' && search.trim()) query.name = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const files = await ClientFile.find(query)
      .populate([{ path: 'quotation', select: 'quoteNumber title' }, ...(req.user?.role === 'admin' ? [{ path: 'owner', select: 'name companyName' }] : [])])
      .sort({ createdAt: -1 }).limit(500).lean();
    res.json({ success: true, data: files.map((f: any) => ({ ...fileView(f), quotation: f.quotation, owner: f.owner })) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** A short-lived signed link to a file the caller owns. */
export const downloadFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    const file = await ClientFile.findOne({ _id: req.params.id, ...accessFilter(req) }).lean();
    if (!file) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    const url = file.deliveryType === 'authenticated'
      ? cloudinary.utils.private_download_url(file.publicId, '', {
          resource_type: file.resourceType,
          type: 'authenticated',
          attachment: true,
          expires_at: Math.floor(Date.now() / 1000) + 5 * 60,
        })
      : file.url;
    res.json({ success: true, data: { url, name: file.name } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Deletes a file the caller owns, from storage and from the library. */
export const deleteFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    const file = await ClientFile.findOne({ _id: req.params.id, ...accessFilter(req) });
    if (!file) {
      res.status(404).json({ success: false, message: 'File not found' });
      return;
    }
    await cloudinary.uploader.destroy(file.publicId, { resource_type: file.resourceType, type: file.deliveryType });
    await file.deleteOne();
    if (file.owner) await logActivity({ client: file.owner, user: req.user?._id, quotation: file.quotation, action: `Deleted ${file.kind}`, details: file.name });
    res.json({ success: true, data: null });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Super admin only: removes any stored image by its public id. */
export const deleteImage = async (req: Request, res: Response): Promise<void> => {
  try {
    const { publicId } = req.body;

    if (!publicId) {
      res.status(400).json({ success: false, message: 'Public ID is required' });
      return;
    }

    await cloudinary.uploader.destroy(publicId);
    await ClientFile.deleteMany({ publicId });

    res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Image library for the picker. A client gets only their own uploaded images. The super admin
 * gets everything in the site's Cloudinary folder, newest first; pass nextCursor to load more.
 */
export const listLibraryImages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role === 'client') {
      const files = await ClientFile.find({ owner: req.user._id, kind: 'image' }).sort({ createdAt: -1 }).limit(500).lean();
      res.json({
        success: true,
        data: {
          images: files.map((f) => ({ url: f.url, publicId: f.name || f.publicId, bytes: f.bytes, createdAt: f.createdAt })),
          nextCursor: null,
        },
      });
      return;
    }
    // Super Admin: the site's own uploads only. Client photos live under tourism/clients/
    // and belong to that client's library, so they are skipped here. Keep paging until
    // there is something to show, so a page made only of client photos is not empty.
    let cursor: string | undefined = typeof req.query.cursor === 'string' && req.query.cursor ? req.query.cursor : undefined;
    const resources: any[] = [];
    for (let page = 0; page < 5 && resources.length < 30; page++) {
      const result = await cloudinary.api.resources({
        type: 'upload',
        resource_type: 'image',
        prefix: 'tourism/',
        max_results: 100,
        direction: 'desc',
        ...(cursor ? { next_cursor: cursor } : {}),
      });
      resources.push(...(result.resources as any[]).filter((r) => !String(r.public_id).startsWith(CLIENT_FOLDER)));
      cursor = (result.next_cursor as string | undefined) ?? undefined;
      if (!cursor) break;
    }
    res.json({
      success: true,
      data: {
        images: resources.map((r) => ({
          url: r.secure_url as string,
          publicId: r.public_id as string,
          width: r.width as number,
          height: r.height as number,
          bytes: r.bytes as number,
          createdAt: r.created_at as string,
        })),
        nextCursor: cursor ?? null,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Could not load the image library' });
  }
};

export default { uploadImage, uploadMultipleImages, uploadDocuments, listFiles, downloadFile, deleteFile, deleteImage, listLibraryImages };
