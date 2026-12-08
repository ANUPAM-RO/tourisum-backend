import mongoose, { Document, Schema } from 'mongoose';

/**
 * A personalised tour quotation sent to one customer, rendered as a branded PDF.
 * Every field is edited from the admin panel; policies left empty fall back to
 * the company defaults in SiteSettings.brochure.
 */
export interface IQuotationDay {
  title: string;
  description: string;
  images: string[];
  stay: string;
  meals: string[];
}

export interface IQuotationHotel {
  name: string;
  location: string;
  googleMapLink: string;
  image: string;
  starRating: number;
  nights: number;
  roomType: string;
}

export interface IQuotationSight {
  name: string;
  image: string;
}

export type QuotationStatus = 'draft' | 'sent' | 'confirmed' | 'cancelled';

export interface IQuotation extends Document {
  /** The client this quotation belongs to; null for the super admin's own quotations. */
  owner: mongoose.Types.ObjectId | null;
  quoteNumber: string;
  shareToken: string;
  status: QuotationStatus;
  tour: mongoose.Types.ObjectId | null;

  title: string;
  tagline: string;
  route: string;
  coverImage: string;
  durationDays: number;
  durationNights: number;
  hotelCategory: string;
  price: number;
  priceLabel: string;
  totalPrice: number | null;
  priceNote: string;

  guest: {
    name: string;
    phone: string;
    email: string;
    adults: number;
    children: number;
    rooms: string;
    mealPlan: string;
    pickup: string;
    drop: string;
    travelDate: string;
  };
  vehicle: { name: string; image: string; description: string };
  intro: { title: string; text: string; image: string };

  days: IQuotationDay[];
  hotels: IQuotationHotel[];
  sights: IQuotationSight[];
  inclusions: string[];
  exclusions: string[];

  /** Empty arrays mean "use the company default from Settings". */
  paymentPolicy: string[];
  cancellationPolicy: string[];
  terms: string[];
  guidelines: string[];

  sections: {
    intro: boolean;
    about: boolean;
    hotels: boolean;
    sights: boolean;
    policies: boolean;
    terms: boolean;
    guidelines: boolean;
    bank: boolean;
  };

  createdAt: Date;
  updatedAt: Date;
}

const daySchema = new Schema<IQuotationDay>(
  {
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    images: [{ type: String }],
    stay: { type: String, default: '' },
    meals: [{ type: String }],
  },
  { _id: false }
);

const hotelSchema = new Schema<IQuotationHotel>(
  {
    name: { type: String, default: '' },
    location: { type: String, default: '' },
    googleMapLink: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    starRating: { type: Number, min: 0, max: 5, default: 3 },
    nights: { type: Number, min: 0, default: 1 },
    roomType: { type: String, default: '' },
  },
  { _id: false }
);

const sightSchema = new Schema<IQuotationSight>(
  {
    name: { type: String, default: '' },
    image: { type: String, default: '' },
  },
  { _id: false }
);

const quotationSchema = new Schema<IQuotation>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    quoteNumber: { type: String, required: true, unique: true },
    shareToken: { type: String, required: true, unique: true, index: true },
    status: { type: String, enum: ['draft', 'sent', 'confirmed', 'cancelled'], default: 'draft' },
    tour: { type: Schema.Types.ObjectId, ref: 'Tour', default: null },

    title: { type: String, required: true, trim: true },
    tagline: { type: String, default: '' },
    route: { type: String, default: '' },
    coverImage: { type: String, default: '' },
    durationDays: { type: Number, min: 1, default: 1 },
    durationNights: { type: Number, min: 0, default: 0 },
    hotelCategory: { type: String, default: '' },
    price: { type: Number, min: 0, default: 0 },
    priceLabel: { type: String, default: 'Per Person' },
    totalPrice: { type: Number, min: 0, default: null },
    priceNote: { type: String, default: '' },

    guest: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      adults: { type: Number, min: 0, default: 2 },
      children: { type: Number, min: 0, default: 0 },
      rooms: { type: String, default: '' },
      mealPlan: { type: String, default: '' },
      pickup: { type: String, default: '' },
      drop: { type: String, default: '' },
      travelDate: { type: String, default: '' },
    },
    vehicle: {
      name: { type: String, default: '' },
      image: { type: String, default: '' },
      description: { type: String, default: '' },
    },
    intro: {
      title: { type: String, default: '' },
      text: { type: String, default: '' },
      image: { type: String, default: '' },
    },

    days: [daySchema],
    hotels: [hotelSchema],
    sights: [sightSchema],
    inclusions: [{ type: String }],
    exclusions: [{ type: String }],

    paymentPolicy: [{ type: String }],
    cancellationPolicy: [{ type: String }],
    terms: [{ type: String }],
    guidelines: [{ type: String }],

    sections: {
      intro: { type: Boolean, default: true },
      about: { type: Boolean, default: true },
      hotels: { type: Boolean, default: true },
      sights: { type: Boolean, default: true },
      policies: { type: Boolean, default: true },
      terms: { type: Boolean, default: true },
      guidelines: { type: Boolean, default: true },
      bank: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.model<IQuotation>('Quotation', quotationSchema);
