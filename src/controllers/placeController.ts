import { Request, Response } from 'express';
import Place from '../models/Place';
import State from '../models/State';
import { IUser } from '../models/User';
import { accessFilter, listFilter, ownerId } from '../utils/scope';
import { SITE_CONTENT, freeSlug, usableBy } from '../utils/ownedContent';
import { logActivity } from '../utils/activity';

interface AuthRequest extends Request {
  user?: IUser;
}

export const getAllPlaces = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page = 1, limit = 10, category, state, city, search, minRating, maxBudget } = req.query;

    const query: any = { published: true, ...SITE_CONTENT };

    if (category) query.category = { $in: [category] };
    if (state) {
      const stateSlug = typeof state === 'string' ? state : String(state);
      const stateDoc = await State.findOne({ slug: stateSlug }).select('_id');
      query.state = stateDoc ? stateDoc._id : stateSlug;
    }
    if (city) query.city = city;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (minRating) query.rating = { $gte: Number(minRating) };

    const places = await Place.find(query)
      .populate('state', 'name slug')
      .populate('city', 'name slug')
      .sort({ rating: -1 })
      .limit(Number(limit) * 1)
      .skip((Number(page) - 1) * Number(limit));

    const total = await Place.countDocuments(query);

    res.json({
      success: true,
      data: places,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getPlaceBySlug = async (req: Request, res: Response): Promise<void> => {
  try {
    const place = await Place.findOne({ slug: req.params.slug, published: true, ...SITE_CONTENT })
      .populate('state', 'name slug')
      .populate('city', 'name slug')
      .populate('hotels')
      .populate('restaurants')
      .populate('nearbySpots.place', 'name slug images category location')
      .populate('reviews.user', 'name avatar');

    if (place) {
      res.json({ success: true, data: place });
    } else {
      res.status(404).json({ success: false, message: 'Place not found' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Fields an editor may not set: ownership, rating and reviews come from the server. */
const clean = (body: any) => {
  const { owner, _id, rating, reviews, createdAt, updatedAt, ...rest } = body ?? {};
  return rest;
};

export const createPlace = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = clean(req.body);
    const place = await Place.create({
      ...data,
      owner: ownerId(req),
      slug: await freeSlug(Place, data.slug || data.name || '', 'place'),
    });
    if (place.owner) await logActivity({ client: place.owner, user: req.user?._id, action: 'Created place', details: place.name });
    res.status(201).json({ success: true, data: place });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updatePlace = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = clean(req.body);
    if (data.slug) data.slug = await freeSlug(Place, data.slug, 'place', req.params.id);
    // A client can only change their own places.
    const place = await Place.findOneAndUpdate({ _id: req.params.id, ...accessFilter(req) }, data, {
      new: true,
      runValidators: true,
    });

    if (place) {
      if (place.owner) await logActivity({ client: place.owner, user: req.user?._id, action: 'Edited place', details: place.name });
      res.json({ success: true, data: place });
    } else {
      res.status(404).json({ success: false, message: 'Place not found' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deletePlace = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const place = await Place.findOneAndDelete({ _id: req.params.id, ...accessFilter(req) });

    if (place) {
      if (place.owner) await logActivity({ client: place.owner, user: req.user?._id, action: 'Deleted place', details: place.name });
      res.json({ success: true, message: 'Place deleted successfully' });
    } else {
      res.status(404).json({ success: false, message: 'Place not found' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const addReview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { rating, comment, photos } = req.body;
    // Only the site's public places take reviews.
    const place = await Place.findOne({ _id: req.params.id, ...SITE_CONTENT });

    if (place) {
      place.reviews.push({
        user: req.user!._id,
        rating,
        comment,
        photos: photos || [],
      });

      const totalReviews = place.reviews.length;
      place.rating = place.reviews.reduce((acc, item) => acc + item.rating, 0) / totalReviews;

      await place.save();
      await place.populate('reviews.user', 'name avatar');
      res.json({ success: true, data: place });
    } else {
      res.status(404).json({ success: false, message: 'Place not found' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSimilarPlaces = async (req: Request, res: Response): Promise<void> => {
  try {
    const place = await Place.findOne({ _id: req.params.id, ...SITE_CONTENT });

    if (place) {
      const similarPlaces = await Place.find({
        _id: { $ne: place._id },
        category: { $in: place.category },
        published: true,
        ...SITE_CONTENT,
      })
        .populate('state', 'name slug')
        .populate('city', 'name slug')
        .limit(6);

      res.json({ success: true, data: similarPlaces });
    } else {
      res.status(404).json({ success: false, message: 'Place not found' });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getCategoryStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const categoryStats = await Place.aggregate([
      { $match: { published: true, owner: null } },
      { $unwind: '$category' },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    res.json({
      success: true,
      data: categoryStats.map((item) => ({
        name: item._id,
        count: item.count,
      })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export default {
  getAllPlaces,
  getPlaceBySlug,
  createPlace,
  updatePlace,
  deletePlace,
  addReview,
  getSimilarPlaces,
  getCategoryStats,
};

// Minimal fields for every published place, used to plot pins on the home-page map.
export const getMapPlaces = async (req: Request, res: Response): Promise<void> => {
  try {
    const places = await Place.find({ published: true, ...SITE_CONTENT })
      .select('name slug location category rating images state')
      .populate('state', 'name slug')
      .lean();

    res.json({
      success: true,
      data: places.map(({ images, ...p }) => ({ ...p, image: images?.[0] ?? null })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── Dashboard ──────────────────────────────────────────────────────────────

/**
 * Places to manage, published or not: a client only their own; the super admin every place,
 * or one client's with ?client=<id>, or the site's with ?client=own.
 */
export const getPlacesAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const places = await Place.find(listFilter(req))
      .select('-reviews')
      .populate('state', 'name slug')
      .populate('city', 'name slug')
      .populate(req.user?.role === 'admin' ? { path: 'owner', select: 'name companyName' } : [])
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: places });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Places that may go on a tour: a client's own plus the site's published ones (super admin: the site's). */
export const getPlaceOptions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const places = await Place.find(usableBy(req.user))
      .select('name slug images state owner')
      .populate('state', 'name slug')
      .sort({ name: 1 })
      .lean();
    res.json({
      success: true,
      data: places.map(({ images, owner, ...p }) => ({ ...p, image: images?.[0] ?? null, mine: !!owner })),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
