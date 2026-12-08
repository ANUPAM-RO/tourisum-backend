import mongoose from 'mongoose';
import Place from '../models/Place';
import { IUser } from '../models/User';

/**
 * Tours and places can belong to a client. Only the site's own content (no owner) is ever
 * shown on the public website, booked or reviewed; a client's content is private to them.
 */
export const SITE_CONTENT = { owner: null } as const;

/**
 * What an account may build on: a client their own content plus the site's published content;
 * the super admin only the site's content, so a client's private place never ends up public.
 */
export function usableBy(user?: IUser) {
  if (user?.role === 'client') return { $or: [{ owner: user._id }, { owner: null, published: true }] };
  return { owner: null };
}

/** Keeps only the place ids this account may put on a tour, in their original order. */
export async function allowedPlaceIds(ids: unknown, user?: IUser): Promise<mongoose.Types.ObjectId[]> {
  if (!Array.isArray(ids)) return [];
  const valid = ids.map(String).filter((id) => mongoose.isValidObjectId(id));
  if (!valid.length) return [];
  const ok = await Place.find({ _id: { $in: valid }, ...usableBy(user) }).select('_id').lean();
  const okSet = new Set(ok.map((p) => String(p._id)));
  return valid.filter((id) => okSet.has(id)).map((id) => new mongoose.Types.ObjectId(id));
}

/** A slug free across all accounts (slugs are unique site-wide): name, name-2, name-3… */
export async function freeSlug(model: mongoose.Model<any>, base: string, fallback: string, excludeId?: unknown) {
  const root = base.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || fallback;
  let slug = root;
  for (let i = 2; await model.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }); i++) slug = `${root}-${i}`;
  return slug;
}
