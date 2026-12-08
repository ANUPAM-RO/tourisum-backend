import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Quotation from '../models/Quotation';
import ClientFile from '../models/ClientFile';
import ActivityLog from '../models/ActivityLog';
import { IUser } from '../models/User';
import { brandedSettings } from '../utils/clientBrand';
import { accessFilter, listFilter } from '../utils/scope';

type AuthRequest = Request & { user?: IUser };

/**
 * Quotation dashboard: counts by status, recent quotations, uploaded files and recent activity.
 * Always computed for the signed-in client; the super admin sees all, or one client's with ?client=.
 * "Pending" is a quotation sent and awaiting the guest, "approved" confirmed, "rejected" cancelled.
 */
export const getQuotationDashboard = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const quoteScope = listFilter(req, 'owner');
    const activityScope = listFilter(req, 'client');
    const [byStatus, recent, files, activity, value] = await Promise.all([
      Quotation.aggregate([{ $match: quoteScope }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Quotation.find(quoteScope)
        .select('quoteNumber title status coverImage guest.name price priceLabel durationNights durationDays updatedAt owner')
        .populate(req.user?.role === 'admin' ? { path: 'owner', select: 'name companyName' } : [])
        .sort({ updatedAt: -1 }).limit(6).lean(),
      ClientFile.aggregate([{ $match: quoteScope }, { $group: { _id: '$kind', n: { $sum: 1 } } }]),
      ActivityLog.find(activityScope)
        .populate([{ path: 'user', select: 'name role' }, ...(req.user?.role === 'admin' ? [{ path: 'client', select: 'name companyName' }] : [])])
        .sort({ createdAt: -1 }).limit(12).lean(),
      Quotation.aggregate([
        { $match: { ...quoteScope, status: 'confirmed' } },
        { $group: { _id: null, total: { $sum: { $ifNull: ['$totalPrice', '$price'] } } } },
      ]),
    ]);
    const count = (s: string) => byStatus.find((r) => r._id === s)?.n ?? 0;
    res.json({
      success: true,
      data: {
        quotations: {
          total: byStatus.reduce((sum, r) => sum + r.n, 0),
          draft: count('draft'),
          pending: count('sent'),
          approved: count('confirmed'),
          rejected: count('cancelled'),
          confirmedValue: value[0]?.total ?? 0,
        },
        images: files.find((r) => r._id === 'image')?.n ?? 0,
        documents: files.find((r) => r._id === 'document')?.n ?? 0,
        recentQuotations: recent,
        recentActivity: activity,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Activity history, newest first, 50 per page (?page=2…). Scoped like the dashboard. */
export const getActivity = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const scope = listFilter(req, 'client');
    const [items, total] = await Promise.all([
      ActivityLog.find(scope)
        .populate([{ path: 'user', select: 'name role' }, { path: 'client', select: 'name companyName' }])
        .sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50).lean(),
      ActivityLog.countDocuments(scope),
    ]);
    res.json({ success: true, data: items, pagination: { total, page, pages: Math.ceil(total / 50) } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * The settings a quotation previews with in the editor: the owning client's branding.
 * ?quotation=<id> uses that quotation's owner (if the caller may open it); otherwise the caller's own.
 */
export const getBranding = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    let owner: mongoose.Types.ObjectId | null = req.user?.role === 'client' ? (req.user._id as mongoose.Types.ObjectId) : null;
    const qid = req.query.quotation;
    if (typeof qid === 'string' && mongoose.isValidObjectId(qid)) {
      const q = await Quotation.findOne({ _id: qid, ...accessFilter(req) }).select('owner').lean();
      if (q) owner = (q.owner as mongoose.Types.ObjectId | null) ?? null;
    }
    res.json({ success: true, data: await brandedSettings(owner) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export default { getQuotationDashboard, getActivity, getBranding };
