import mongoose, { Document, Schema } from 'mongoose';

// Site-wide content editable from the admin panel. There is only ever one document.
export interface ISiteSettings extends Document {
  siteName: string;
  tagline: string;
  description: string;
  contact: {
    agentName: string;
    agentTitle: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    workingHours: string;
    mapUrl: string;
  };
  highlights: string[];
  about: {
    heading: string;
    intro: string;
    story: string;
    mission: string;
    vision: string;
    image: string;
  };
  social: {
    facebook: string;
    instagram: string;
    twitter: string;
    youtube: string;
  };
  /** Company branding and standard text printed on every quotation PDF. */
  brochure: {
    companyName: string;
    logo: string;
    website: string;
    registrationNo: string;
    primaryColor: string;
    accentColor: string;
    coverServices: string[];
    aboutTitle: string;
    aboutText: string;
    aboutImage: string;
    paymentPolicy: string[];
    cancellationPolicy: string[];
    terms: string[];
    guidelines: string[];
    bookingText: string;
    bank: {
      accountName: string;
      accountNumber: string;
      accountType: string;
      bankName: string;
      branch: string;
      ifsc: string;
      upiId: string;
      qrImage: string;
    };
    thankYouText: string;
    thankYouImages: string[];
  };
}

export const DEFAULT_BROCHURE = {
  companyName: '',
  logo: '',
  website: '',
  registrationNo: '',
  primaryColor: '#1e4d8c',
  accentColor: '#f59e0b',
  coverServices: ['Sightseeing', 'Hotel', 'Transport', 'All Taxes', 'Meals'],
  aboutTitle: 'Travel With Us',
  aboutText:
    'For years we have been a trusted companion for seamless, unforgettable journeys. Our 24/7 support means you feel at home from the moment you arrive.\n\nWith expert guides revealing hidden gems and iconic landmarks, and itineraries tailored to you, we make every trip extraordinary. From transport to personal care, we handle it all.',
  aboutImage: '',
  paymentPolicy: [
    'No booking will be confirmed without an advance payment.',
    '50% of the total package cost is accepted as an advance to book your package.',
    'The balance is payable on arrival at the destination.',
    'Online, offline and card payments are accepted without any extra charges.',
  ],
  cancellationPolicy: [
    'Cancellations are accepted only for a genuine reason.',
    '30 days or more before arrival: 5% service charge.',
    '15–30 days before arrival: 30% of the package cost.',
    '7–14 days before arrival: 50% of the package cost.',
    '1–6 days before arrival: 100% of the package cost.',
  ],
  terms: [
    'We plan all arrangements in advance and changes are rare. If any change is needed we will inform you at the earliest possible date.',
    'If we cannot provide the booked arrangements for reasons beyond our control (e.g. bad weather), we will first offer alternative dates; if the tour has already started, the unused portion is refunded pro-rata.',
    'Our liability is limited in all cases to refunding the tour price we charged.',
    'Requests to change a confirmed booking must be made in writing by the person who booked. Any extra cost of the change is borne by the guest.',
    'If you face any problem during your holiday, please inform the supplier and our representative immediately so we can set things right.',
    'All booking vouchers and tickets are provided 3 days before departure.',
  ],
  guidelines: [
    'Please clarify all inclusions and exclusions before booking. All rates are nett and non-commissionable.',
    'Optional tours are paid directly by the guest. No refund is given for unused services.',
    'We are not responsible for itinerary changes due to landslides, flight cancellations, weather or other unforeseen events; any extra cost is payable by the guest.',
    'If a confirmed hotel cannot provide rooms, accommodation of the same category will be arranged.',
    'Check-in and check-out time at all hotels is 12:00 noon. Meals are a fixed menu / buffet.',
    'Package prices may change with revisions in hotel tariffs, transport costs (including fuel) or government taxes.',
  ],
  bookingText:
    'We are excited to help you book your dream holiday, subject to availability from our partner hotels at the time of payment.\n\nTo confirm your package, please deposit 50% of the package amount to the bank account below. The balance is payable on arrival.',
  bank: {
    accountName: '',
    accountNumber: '',
    accountType: 'Current Account',
    bankName: '',
    branch: '',
    ifsc: '',
    upiId: '',
    qrImage: '',
  },
  thankYouText: 'Thank you for choosing us. We look forward to making your journey unforgettable!',
  thankYouImages: [] as string[],
};

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    siteName: { type: String, default: 'India Tourism', trim: true },
    tagline: { type: String, default: 'Discover India', trim: true },
    description: {
      type: String,
      default: 'Discover the beauty of India. Explore destinations, plan your trips and create unforgettable memories.',
    },
    contact: {
      agentName: { type: String, default: 'Anupam Roy' },
      agentTitle: { type: String, default: 'Travel Expert & Tour Planner' },
      phone: { type: String, default: '+91 82502 17470' },
      whatsapp: { type: String, default: '+91 82502 17470' },
      email: { type: String, default: 'anupamroy575@gmail.com' },
      address: { type: String, default: 'Kolkata, West Bengal, India' },
      workingHours: { type: String, default: 'Mon–Sat, 9:00 AM – 8:00 PM' },
      mapUrl: { type: String, default: '' },
    },
    highlights: {
      type: [String],
      default: ['Custom itineraries', 'Hotel & transport booking', 'Best-price guarantee', '24×7 on-trip support'],
    },
    about: {
      heading: { type: String, default: 'Helping you discover Incredible India' },
      intro: {
        type: String,
        default: 'We are a small team of travellers who love India and want to help you explore it — from Himalayan passes to Kerala backwaters.',
      },
      story: {
        type: String,
        default:
          'What started as a passion for travel has become a complete travel guide covering states, cities and tourist places across India. We combine honest information with personal trip planning so you can travel with confidence.',
      },
      mission: { type: String, default: 'Make travel across India simple, affordable and memorable for everyone.' },
      vision: { type: String, default: 'To be the most trusted companion for exploring every corner of India.' },
      image: { type: String, default: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da' },
    },
    social: {
      facebook: { type: String, default: '' },
      instagram: { type: String, default: '' },
      twitter: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    brochure: {
      companyName: { type: String, default: DEFAULT_BROCHURE.companyName },
      logo: { type: String, default: DEFAULT_BROCHURE.logo },
      website: { type: String, default: DEFAULT_BROCHURE.website },
      registrationNo: { type: String, default: DEFAULT_BROCHURE.registrationNo },
      primaryColor: { type: String, default: DEFAULT_BROCHURE.primaryColor },
      accentColor: { type: String, default: DEFAULT_BROCHURE.accentColor },
      coverServices: { type: [String], default: DEFAULT_BROCHURE.coverServices },
      aboutTitle: { type: String, default: DEFAULT_BROCHURE.aboutTitle },
      aboutText: { type: String, default: DEFAULT_BROCHURE.aboutText },
      aboutImage: { type: String, default: DEFAULT_BROCHURE.aboutImage },
      paymentPolicy: { type: [String], default: DEFAULT_BROCHURE.paymentPolicy },
      cancellationPolicy: { type: [String], default: DEFAULT_BROCHURE.cancellationPolicy },
      terms: { type: [String], default: DEFAULT_BROCHURE.terms },
      guidelines: { type: [String], default: DEFAULT_BROCHURE.guidelines },
      bookingText: { type: String, default: DEFAULT_BROCHURE.bookingText },
      bank: {
        accountName: { type: String, default: '' },
        accountNumber: { type: String, default: '' },
        accountType: { type: String, default: DEFAULT_BROCHURE.bank.accountType },
        bankName: { type: String, default: '' },
        branch: { type: String, default: '' },
        ifsc: { type: String, default: '' },
        upiId: { type: String, default: '' },
        qrImage: { type: String, default: '' },
      },
      thankYouText: { type: String, default: DEFAULT_BROCHURE.thankYouText },
      thankYouImages: { type: [String], default: [] },
    },
  },
  { timestamps: true }
);

export default mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema);
