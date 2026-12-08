import mongoose from 'mongoose';
import SiteSettings from '../models/SiteSettings';
import User, { IClientBrand } from '../models/User';

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/**
 * The site settings a quotation is printed with. For a quotation owned by a client, the
 * client's own company details replace the site's; any brand field left empty keeps the site's value.
 */
export async function brandedSettings(ownerId?: mongoose.Types.ObjectId | string | null) {
  // Not lean: a hydrated document fills fields added after it was saved (e.g. brochure) with schema defaults.
  const settings = ((await SiteSettings.findOne()) ?? (await SiteSettings.create({}))).toObject() as any;
  if (!ownerId) return settings;

  const owner = await User.findById(ownerId).select('role name companyName brand').lean();
  if (!owner || owner.role !== 'client') return settings;
  const brand = (owner.brand ?? {}) as Partial<IClientBrand>;
  const b = settings.brochure;

  const companyName = [brand.companyName, owner.companyName, owner.name].find(filled) ?? b.companyName;
  b.companyName = companyName;
  settings.siteName = companyName;
  // A client's PDF never shows the site owner's logo, about page photo or bank account by accident.
  b.logo = brand.logo ?? '';
  b.website = brand.website ?? '';
  b.registrationNo = '';
  if (filled(brand.primaryColor)) b.primaryColor = brand.primaryColor;
  if (filled(brand.accentColor)) b.accentColor = brand.accentColor;
  if (filled(brand.aboutTitle)) b.aboutTitle = brand.aboutTitle;
  if (filled(brand.aboutText)) b.aboutText = brand.aboutText;
  b.aboutImage = brand.aboutImage ?? '';
  b.bank = {
    ...b.bank,
    accountName: brand.bank?.accountName ?? '',
    accountNumber: brand.bank?.accountNumber ?? '',
    bankName: brand.bank?.bankName ?? '',
    branch: brand.bank?.branch ?? '',
    ifsc: brand.bank?.ifsc ?? '',
    upiId: brand.bank?.upiId ?? '',
    qrImage: brand.bank?.qrImage ?? '',
  };
  settings.contact = {
    ...settings.contact,
    phone: brand.phone ?? '',
    whatsapp: brand.phone ?? '',
    email: brand.email ?? '',
    address: brand.address ?? '',
  };
  return settings;
}
