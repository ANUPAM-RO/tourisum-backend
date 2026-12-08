import { Request } from 'express';
import mongoose from 'mongoose';
import { IUser } from '../models/User';

type AuthRequest = Request & { user?: IUser };

/**
 * Filter that limits a single-record lookup to what the signed-in account may touch:
 * a client only their own records, the super admin everything.
 * Never built from ids in the request body.
 */
export function accessFilter(req: AuthRequest, field = 'owner'): Record<string, unknown> {
  return req.user?.role === 'client' ? { [field]: req.user._id } : {};
}

/**
 * Filter for lists. A client always sees only their own records; the super admin sees all,
 * or one client's with ?client=<id>, or only their own with ?client=own.
 */
export function listFilter(req: AuthRequest, field = 'owner'): Record<string, unknown> {
  if (req.user?.role === 'client') return { [field]: req.user._id };
  const c = req.query.client;
  if (c === 'own') return { [field]: null };
  if (typeof c === 'string' && mongoose.isValidObjectId(c)) return { [field]: new mongoose.Types.ObjectId(c) };
  return {};
}

/** The owner stored on a new record: the client's own id, or null for the super admin. */
export const ownerId = (req: AuthRequest) => (req.user?.role === 'client' ? (req.user._id as mongoose.Types.ObjectId) : null);
