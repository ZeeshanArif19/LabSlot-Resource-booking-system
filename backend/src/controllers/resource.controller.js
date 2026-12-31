const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const { AppError } = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isNonEmptyString, escapeRegex, clampInt } = require('../utils/validators');
const {
  FIXED_SLOTS,
  isValidDateString,
  todayString,
  isPastDate,
  isPastSlotToday,
} = require('../utils/slots');

const isValidHttpUrl = (value) => {
  if (value === null || value === undefined || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

// GET /api/resources — public (or authenticated) browse with search, category, pagination.
// By default returns active resources; admins can pass ?includeInactive=true.
exports.listResources = asyncHandler(async (req, res) => {
  const { search, category, includeInactive, page, limit } = req.query;
  const filter = {};

  const wantsInactive = includeInactive === 'true' && req.user && req.user.role === 'ADMIN';
  if (!wantsInactive) {
    filter.isActive = true;
  }

  if (isNonEmptyString(category)) {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }

  if (isNonEmptyString(search)) {
    const re = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: re }, { description: re }, { location: re }, { category: re }];
  }

  const pageNum = clampInt(page, { min: 1, max: 1000, fallback: 1 });
  const limitNum = clampInt(limit, { min: 1, max: 100, fallback: 12 });
  const skip = (pageNum - 1) * limitNum;

  const [items, total, categories] = await Promise.all([
    Resource.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    Resource.countDocuments(filter),
    Resource.distinct('category', wantsInactive ? {} : { isActive: true }),
  ]);

  res.json({
    items,
    total,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
    categories: categories.sort(),
  });
});

// GET /api/resources/:id — returns a single resource.
exports.getResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found.', 404);

  const isAdmin = req.user && req.user.role === 'ADMIN';
  if (!resource.isActive && !isAdmin) {
    throw new AppError('Resource not found.', 404);
  }

  res.json(resource);
});

// GET /api/resources/:id/availability?date=YYYY-MM-DD
// Returns fixed slots with availability status for the requested date.
exports.getAvailability = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource || !resource.isActive) {
    throw new AppError('Resource not found.', 404);
  }

  const now = new Date();
  const date = req.query.date || todayString(now);
  if (!isValidDateString(date)) {
    throw new AppError('Date must be in YYYY-MM-DD format.', 400);
  }

  const activeBookings = await Booking.find({
    resourceId: resource._id,
    bookingDate: date,
    status: { $in: ['PENDING', 'APPROVED'] },
  }).select('timeSlot status studentId');

  const bySlot = new Map(activeBookings.map((b) => [b.timeSlot, b]));
  const dateInPast = isPastDate(date, now);
  const currentUserId = req.user ? req.user.id : null;
  const isAdmin = Boolean(req.user && req.user.role === 'ADMIN');

  const slots = FIXED_SLOTS.map((timeSlot) => {
    const existing = bySlot.get(timeSlot);
    const past = dateInPast || isPastSlotToday(date, timeSlot, now);
    const isMine = existing ? existing.studentId.toString() === currentUserId : false;
    let state = 'AVAILABLE';
    if (existing) {
      // Only the booking owner and admins see PENDING/APPROVED; others see BOOKED.
      state = isMine || isAdmin ? existing.status : 'BOOKED';
    } else if (past) {
      state = 'PAST';
    }

    return {
      timeSlot,
      status: state,
      available: state === 'AVAILABLE',
      isMine,
    };
  });

  res.json({
    resourceId: resource._id,
    date,
    slots,
  });
});

// POST /api/resources — ADMIN only.
exports.createResource = asyncHandler(async (req, res) => {
  const { name, category, description, location, imageUrl, isActive } = req.body;

  if (!isNonEmptyString(name)) throw new AppError('Resource name is required.', 400);
  if (!isNonEmptyString(category)) throw new AppError('Category is required.', 400);
  if (!isNonEmptyString(location)) throw new AppError('Location is required.', 400);
  if (!isValidHttpUrl(imageUrl)) {
    throw new AppError('Image URL must be a valid http or https URL.', 400);
  }

  const resource = await Resource.create({
    name: name.trim(),
    category: category.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    location: location.trim(),
    imageUrl: isNonEmptyString(imageUrl) ? imageUrl.trim() : null,
    isActive: typeof isActive === 'boolean' ? isActive : true,
  });

  res.status(201).json(resource);
});

// PATCH /api/resources/:id — ADMIN only.
exports.updateResource = asyncHandler(async (req, res) => {
  const { name, category, description, location, imageUrl, isActive } = req.body;
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found.', 404);

  if (name !== undefined) {
    if (!isNonEmptyString(name)) throw new AppError('Resource name cannot be empty.', 400);
    resource.name = name.trim();
  }
  if (category !== undefined) {
    if (!isNonEmptyString(category)) throw new AppError('Category cannot be empty.', 400);
    resource.category = category.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string') throw new AppError('Description must be a string.', 400);
    resource.description = description.trim();
  }
  if (location !== undefined) {
    if (!isNonEmptyString(location)) throw new AppError('Location cannot be empty.', 400);
    resource.location = location.trim();
  }
  if (imageUrl !== undefined) {
    if (!isValidHttpUrl(imageUrl)) {
      throw new AppError('Image URL must be a valid http or https URL.', 400);
    }
    resource.imageUrl = isNonEmptyString(imageUrl) ? imageUrl.trim() : null;
  }
  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') throw new AppError('isActive must be a boolean.', 400);
    resource.isActive = isActive;
  }

  await resource.save();
  res.json(resource);
});

// DELETE /api/resources/:id — ADMIN only.
// Soft-deletes (sets isActive = false) so historical bookings remain intact.
exports.deleteResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found.', 404);

  resource.isActive = false;
  await resource.save();

  res.json({ message: 'Resource deactivated.', resource });
});
