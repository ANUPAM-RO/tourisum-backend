import crypto from 'crypto';
import { Request, Response } from 'express';
import Quotation from '../models/Quotation';
import SiteSettings from '../models/SiteSettings';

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

export const getQuotations = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, search } = req.query;
    const query: any = {};
    if (status && status !== 'all') query.status = status;
    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ quoteNumber: rx }, { title: rx }, { 'guest.name': rx }, { 'guest.phone': rx }];
    }
    const quotations = await Quotation.find(query)
      .select('quoteNumber shareToken status title route coverImage durationDays durationNights price priceLabel totalPrice guest updatedAt createdAt')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: quotations });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findById(req.params.id).lean();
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
    // Not lean: a hydrated document fills fields added after it was saved (e.g. brochure) with schema defaults.
    const settings = (await SiteSettings.findOne()) ?? (await SiteSettings.create({}));
    res.json({ success: true, data: { quotation, settings: settings.toObject() } });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const data = pick(req.body);
    if (!String(data.title ?? '').trim()) {
      res.status(400).json({ success: false, message: 'Trip title is required' });
      return;
    }
    const quotation = await Quotation.create({ ...data, quoteNumber: await nextQuoteNumber(), shareToken: newToken() });
    res.status(201).json({ success: true, data: quotation });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findById(req.params.id);
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    quotation.set(pick(req.body));
    await quotation.save();
    res.json({ success: true, data: quotation });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

/** Copy of a quotation with a new number and share link, as a draft — for quoting the same trip to another guest. */
export const duplicateQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const source = await Quotation.findById(req.params.id).lean();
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
    res.status(201).json({ success: true, data: copy });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteQuotation = async (req: Request, res: Response): Promise<void> => {
  try {
    const quotation = await Quotation.findByIdAndDelete(req.params.id);
    if (!quotation) {
      res.status(404).json({ success: false, message: 'Quotation not found' });
      return;
    }
    res.json({ success: true, data: null });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
