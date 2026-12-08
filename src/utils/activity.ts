import mongoose from 'mongoose';
import ActivityLog from '../models/ActivityLog';

/** Records an activity; never fails the request that caused it. */
export async function logActivity(entry: {
  client: mongoose.Types.ObjectId | string | null;
  user?: mongoose.Types.ObjectId | string | null;
  action: string;
  details?: string;
  quotation?: mongoose.Types.ObjectId | string | null;
}) {
  try {
    await ActivityLog.create({ details: '', quotation: null, user: null, ...entry });
  } catch (error) {
    console.error('Activity log failed:', error);
  }
}
