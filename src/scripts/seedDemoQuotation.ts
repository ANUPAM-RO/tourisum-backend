/**
 * Seeds a complete demo quotation — a 5N/6D Kashmir trip — to show what the quotation PDF can do.
 * Safe to run again: it updates the same demo instead of adding another.
 *
 *   npm run seed:demo-quotation
 *
 * Open it at <frontend>/quotation/demo-kashmir, or from Admin → Quotations & PDF.
 * Photos are served by the frontend from /demo/kashmir (frontend/public/demo/kashmir).
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Quotation from '../models/Quotation';

dotenv.config();

const img = (name: string) => `/demo/kashmir/${name}.jpg`;

const demo = {
  quoteNumber: 'Q-DEMO',
  shareToken: 'demo-kashmir',
  status: 'sent' as const,
  title: 'Kashmir',
  tagline: 'Paradise found..!',
  route: 'Srinagar | Gulmarg | Pahalgam | Sonmarg',
  coverImage: img('cover'),
  durationDays: 6,
  durationNights: 5,
  hotelCategory: '3 Star',
  price: 10500,
  priceLabel: 'Per Person',
  totalPrice: null,
  priceNote: 'Based on 8 guests in 4 rooms. No GST on bank transfers.',

  guest: {
    name: 'Mr. Anupam',
    phone: '',
    email: '',
    adults: 8,
    children: 0,
    rooms: '4 Rooms (double sharing)',
    mealPlan: 'Breakfast & Dinner',
    pickup: 'Jammu Airport / Railway Station',
    drop: 'Jammu Airport / Railway Station',
    travelDate: 'End of March',
  },
  vehicle: {
    name: 'Tempo Traveller (13 Seater)',
    image: '',
    description: 'Pick-up, drop and all sightseeing as per the itinerary. Non-AC.',
  },
  intro: {
    title: 'Imagine a land where every season paints a new masterpiece. Kashmir, the “Crown Jewel of India”, transforms with time.',
    text:
      'In winter its snow-clad mountains call to adventurers, making the perfect playground for skiing and snowboarding. ' +
      'As spring breathes life into the valley, an explosion of blossoms, clear blue skies and shimmering lakes greets you. ' +
      'By summer, the emerald meadows and fragrant orchards whisper tales of tranquillity and beauty.\n\n' +
      'Are you ready to lose yourself in the splendour of this paradise? Let us craft your unforgettable escape to Kashmir — where every moment feels like a dream.',
    image: img('intro'),
  },

  days: [
    {
      title: 'Arrival in Jammu & transfer to Srinagar',
      description: [
        'Arrive at Jammu Airport / Railway Station, where our escort greets you and transfers you to your hotel in Srinagar.',
        'After freshening up, sightseeing of Nishat Garden, Shalimar Garden, Tulip Garden (April only), Chashme Shahi, Pari Mahal, Shankaracharya Temple and Hazratbal Dargah.',
        'In the evening, enjoy a Shikara ride on Dal Lake.',
      ].join('\n'),
      images: [img('dal-lake-sunset'), img('shikara-ride'), img('shalimar-garden')],
      stay: 'Sideeq Palace, Srinagar',
      meals: ['Dinner'],
    },
    {
      title: 'Srinagar – Sonmarg – Srinagar',
      description: [
        'After breakfast, drive to Sonmarg (96 km, 2–3 hours), the “Meadow of Gold”.',
        'Full-day excursion: Thajiwas Glacier, Zero Point, Fish Point and snow-covered mountains (local car / pony ride at your own cost).',
        'Return to Srinagar in the evening.',
      ].join('\n'),
      images: [img('sonmarg-valley'), img('sonmarg')],
      stay: 'Sideeq Palace, Srinagar',
      meals: ['Breakfast', 'Dinner'],
    },
    {
      title: 'Srinagar – Gulmarg – Srinagar',
      description: [
        'After breakfast, head to world-famous Gulmarg, the “Meadow of Flowers”.',
        'Ride the Gulmarg Gondola cable car, one of the highest in the world (tickets at your own cost).',
        'Paragliding, skiing and sledging are available at your own cost.',
      ].join('\n'),
      images: [img('gulmarg-skiing'), img('gulmarg-sledge'), img('gulmarg')],
      stay: 'Sideeq Palace, Srinagar',
      meals: ['Breakfast', 'Dinner'],
    },
    {
      title: 'Srinagar – Doodhpathri (or Mansbal & Kheer Bhawani) – Srinagar',
      description: [
        'After breakfast, a day trip to Doodhpathri, the “Valley of Milk”, where streams rush over the rocks looking like milk.',
        'The main attractions are the waterfalls and meadows. ATV bike rides at your own cost.',
        'Return to Srinagar for a night on a traditional houseboat.',
      ].join('\n'),
      images: [img('doodhpathri'), img('doodhpathri-stream')],
      stay: 'Houseboat, Ghat No. 7, Dal Lake',
      meals: ['Breakfast', 'Dinner'],
    },
    {
      title: 'Srinagar – Pahalgam',
      description: [
        'After breakfast, drive to Pahalgam (95 km).',
        'En route (included): dry-fruit market, saffron fields and Apple Valley.',
        'Optional: Aru Valley, Chandanwari and Betaab Valley by local cab, or Baisaran (“Mini Switzerland”), Kashmir Valley, Kani Marg and the waterfall by pony — at your own cost.',
      ].join('\n'),
      images: [img('pahalgam'), img('lidder-river')],
      stay: 'Fresh Water Resort, Pahalgam',
      meals: ['Breakfast', 'Dinner'],
    },
    {
      title: 'Pahalgam – Jammu, departure',
      description: 'After breakfast, drive to Jammu Railway Station / Airport for your onward journey — with sweet memories of paradise.',
      images: [img('snow-road')],
      stay: '',
      meals: ['Breakfast'],
    },
  ],

  hotels: [
    { name: 'Sideeq Palace', location: 'Srinagar', image: '', starRating: 3, nights: 3, roomType: 'Double sharing' },
    { name: 'Houseboat, Ghat No. 7', location: 'Dal Lake, Srinagar', image: img('dal-lake-sunset'), starRating: 3, nights: 1, roomType: 'Double sharing' },
    { name: 'Fresh Water Resort', location: 'Pahalgam', image: '', starRating: 3, nights: 1, roomType: 'Double sharing' },
  ],

  sights: [
    { name: 'Nagin Valley', image: img('nagin-valley') },
    { name: 'Dal Lake', image: img('dal-lake') },
    { name: 'Gulmarg', image: img('gulmarg') },
    { name: 'Pahalgam', image: img('pahalgam') },
    { name: 'Shalimar Garden', image: img('shalimar-garden') },
    { name: 'Sonmarg', image: img('sonmarg') },
    { name: 'Nishat Garden', image: img('nishat-garden') },
    { name: 'Baisaran', image: img('baisaran') },
    { name: 'Lidder River', image: img('lidder-river') },
  ],

  inclusions: [
    'Pick-up from and drop at Jammu Airport / Railway Station',
    'Accommodation for 5 nights in 3-star hotels / houseboat (double sharing)',
    'Meals: 5 breakfasts and 5 dinners',
    'All transfers and sightseeing as per the itinerary (non-AC vehicle)',
    'Heating blankets / hot-water bottles in winter',
    '1-hour Shikara ride on Dal Lake',
    'Free Apple Valley tour',
    'All toll taxes and parking charges',
    'Welcome drink and Kashmiri shawl on arrival',
    '2 non-veg dinners on the houseboat and 2 at the valley resort (chicken & mutton)',
  ],
  exclusions: [
    'Snow chains / local car in Sonmarg',
    'Chained cab from Tangmarg to Gulmarg',
    'Gulmarg Gondola tickets',
    'Garden entry tickets and camera fees',
    'Lunch',
    'Guide charges',
    'Shopping and any other entry costs',
    'Anything not mentioned in the inclusions',
  ],

  // Empty = use the company defaults from Settings → PDF Brochure.
  paymentPolicy: [],
  cancellationPolicy: [],
  terms: [],
  // Trip-specific guidelines from the original Kashmir quotation.
  guidelines: [
    'In case of a natural calamity or heavy snowfall, chained jeeps must be used from Tangmarg to Gulmarg. Guests pay directly at Tangmarg — approx. ₹2,000 per chained jeep for the return trip.',
    'In Gulmarg the vehicle drops at main Gulmarg or your hotel; from there walk or take ponies (paid directly) for local sightseeing. During heavy snowfall the vehicle changes at Tangmarg, about 14 km before Gulmarg.',
    'In Pahalgam, sightseeing of Chandanwari, Betaab Valley, Baisaran Valley and Aru Valley is not included; hire a local taxi directly at Pahalgam.',
    'In Sonmarg the vehicle drops at main Sonmarg; from there walk to Thajiwas or take ponies on direct payment. The route closes during heavy snowfall.',
    'Please clarify all inclusions and exclusions before booking. Rates are nett and non-commissionable. Optional tours are paid directly by the guest; no refund for unused services.',
    'We are not responsible for itinerary changes due to landslides, flight cancellations, weather or other unforeseen events; any additional cost is payable by the guest.',
    'If a confirmed hotel cannot provide rooms, accommodation of the same category will be arranged. Check-in / check-out at all properties is 12:00 noon; meals are a fixed menu / buffet.',
    'Prices may change with revisions in hotel tariffs, transport costs (including fuel) or taxes levied by the Government of Jammu & Kashmir.',
  ],

  sections: { intro: true, about: true, hotels: true, sights: true, policies: true, terms: true, guidelines: true, bank: true },
};

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tourism-db');
    const existing = await Quotation.findOne({ shareToken: demo.shareToken });
    if (existing) {
      existing.set(demo);
      await existing.save();
      console.log(`Updated demo quotation ${existing.quoteNumber}`);
    } else {
      const created = await Quotation.create(demo);
      console.log(`Created demo quotation ${created.quoteNumber}`);
    }
    console.log(`Open it at ${process.env.FRONTEND_URL || 'http://localhost:3000'}/quotation/${demo.shareToken}`);
  } catch (error) {
    console.error('Failed to seed demo quotation:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
