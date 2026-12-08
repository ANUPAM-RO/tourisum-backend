import mongoose, { Document, Schema } from 'mongoose';

export type ClientFileKind = 'image' | 'document';

/**
 * An image or document uploaded by a client (or the super admin), optionally attached to one
 * quotation. Images are public by URL so they can print in the customer's PDF; documents are
 * stored privately and only served through an authorised download link.
 */
export interface IClientFile extends Document {
  /** Owning client; null for files the super admin uploaded. */
  owner: mongoose.Types.ObjectId | null;
  quotation: mongoose.Types.ObjectId | null;
  kind: ClientFileKind;
  name: string;
  url: string;
  publicId: string;
  /** Cloudinary resource type and delivery type, needed to delete or sign the file. */
  resourceType: 'image' | 'raw';
  deliveryType: 'upload' | 'authenticated';
  fileType: string;
  bytes: number;
  uploadedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const clientFileSchema = new Schema<IClientFile>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    quotation: { type: Schema.Types.ObjectId, ref: 'Quotation', default: null, index: true },
    kind: { type: String, enum: ['image', 'document'], required: true },
    name: { type: String, default: '' },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    resourceType: { type: String, enum: ['image', 'raw'], default: 'image' },
    deliveryType: { type: String, enum: ['upload', 'authenticated'], default: 'upload' },
    fileType: { type: String, default: '' },
    bytes: { type: Number, default: 0 },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

clientFileSchema.index({ owner: 1, kind: 1, createdAt: -1 });

export default mongoose.model<IClientFile>('ClientFile', clientFileSchema);
