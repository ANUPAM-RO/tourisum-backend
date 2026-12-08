import mongoose, { Document, Schema } from 'mongoose';

/** One thing a client (or the super admin) did, shown on the dashboards and to the super admin. */
export interface IActivityLog extends Document {
  /** The client the activity belongs to; null for the super admin's own work. */
  client: mongoose.Types.ObjectId | null;
  /** Who did it (the client, or the super admin acting on a client's account). */
  user: mongoose.Types.ObjectId | null;
  action: string;
  details: string;
  quotation: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    client: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    details: { type: String, default: '' },
    quotation: { type: Schema.Types.ObjectId, ref: 'Quotation', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ client: 1, createdAt: -1 });

export default mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
