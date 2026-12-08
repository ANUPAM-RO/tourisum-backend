import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

/** What a client account may use: only its own quotations, or the website admin as well. */
export type ClientAccess = 'quotation' | 'full';
export type ClientStatus = 'active' | 'inactive' | 'suspended';

/**
 * A client's own company details. Their quotation PDFs print these instead of the site's
 * brochure settings; any field left empty falls back to the site's value.
 */
export interface IClientBrand {
  companyName: string;
  logo: string;
  website: string;
  phone: string;
  email: string;
  address: string;
  primaryColor: string;
  accentColor: string;
  aboutTitle: string;
  aboutText: string;
  aboutImage: string;
  bank: {
    accountName: string;
    accountNumber: string;
    bankName: string;
    branch: string;
    ifsc: string;
    upiId: string;
    qrImage: string;
  };
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  /** user: website visitor · admin: owner of the site · client: a business registered by the admin. */
  role: 'user' | 'admin' | 'client';
  /** Clients only. */
  access: ClientAccess;
  /** Clients only: an inactive or suspended client cannot log in or use the API. */
  status: ClientStatus;
  /** Clients only: an optional login name, used instead of the email address. */
  username?: string;
  companyName: string;
  brand: IClientBrand;
  /** Tokens issued before this time stop working, so a password reset signs the account out everywhere. */
  passwordChangedAt?: Date;
  avatar?: string;
  phone?: string;
  favorites: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ['user', 'admin', 'client'], default: 'user' },
    access: { type: String, enum: ['quotation', 'full'], default: 'quotation' },
    status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    passwordChangedAt: { type: Date },
    companyName: { type: String, trim: true, default: '' },
    brand: {
      companyName: { type: String, trim: true, default: '' },
      logo: { type: String, default: '' },
      website: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      primaryColor: { type: String, default: '' },
      accentColor: { type: String, default: '' },
      aboutTitle: { type: String, default: '' },
      aboutText: { type: String, default: '' },
      aboutImage: { type: String, default: '' },
      bank: {
        accountName: { type: String, default: '' },
        accountNumber: { type: String, default: '' },
        bankName: { type: String, default: '' },
        branch: { type: String, default: '' },
        ifsc: { type: String, default: '' },
        upiId: { type: String, default: '' },
        qrImage: { type: String, default: '' },
      },
    },
    avatar: { type: String },
    phone: { type: String },
    favorites: [{ type: Schema.Types.ObjectId, ref: 'Place' }],
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  // Skip hashing if password is already a bcrypt hash
  if (this.password.startsWith('$2b$') || this.password.startsWith('$2a$')) return;
  this.password = await bcrypt.hash(this.password, 10);
  // Not on sign-up; a later change of password ends every existing session.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

export default mongoose.model<IUser>('User', userSchema);
