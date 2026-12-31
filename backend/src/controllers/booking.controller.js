const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Resource = require('../models/Resource');
const { AppError } = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isNonEmptyString, clampInt } = require('../utils/validators');
const {
  isValidSlot,
  isValidDateString,
  isPastDate,
  isPastSlotToday,
  makeSlotKey,
} = require('../utils/slots');

const VALID_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

// POST /api/bookings — STUDENT creates a booking request.
exports.createBooking = asyncHandler(async (req, res) => {
  const { resourceId, bookingDate, timeSlot, purpose } = req.body;

  if (!resourceId || !mongoose.isValidObjectId(resourceId)) {
    throw new AppError('A valid resourceId is required.', 400);
  }
  if (!isValidDateString(bookingDate)) {
    throw new AppError('bookingDate must be in YYYY-MM-DD format.', 400);
  }
  const now = new Date();
  if (isPastDate(bookingDate, now)) {
    throw new AppError('Cannot book a date in the past.', 400);
  }
  if (!isValidSlot(timeSlot)) {
    throw new AppError('Invalid timeSlot.', 400);
  }
  if (isPastSlotToday(bookingDate, timeSlot, now)) {
    throw new AppError('Cannot book a time slot that has already started or passed.', 400);
  }
  if (!isNonEmptyString(purpose)) {
    throw new AppError('Purpose is required.', 400);
  }
  if (purpose.trim().length > 500) {
    throw new AppError('Purpose must be at most 500 characters.', 400);
  }

  const resource = await Resource.findById(resourceId);
  if (!resource || !resource.isActive) {
    throw new AppError('Resource not found or is currently inactive.', 404);
  }

  // Prevent a student from double-booking themselves in the same date & time slot.
  const studentConflict = await Booking.findOne({
    studentId: req.user.id,
    bookingDate,
    timeSlot,
    status: { $in: ['PENDING', 'APPROVED'] },
  });
  if (studentConflict) {
    throw new AppError('You already have an active booking for this date and time slot.', 409);
  }

  // Atomic slot reservation enforced by the partial unique index on activeSlotKey.
  const activeSlotKey = makeSlotKey(resource._id.toString(), bookingDate, timeSlot);
  const booking = await Booking.create({
    studentId: req.user.id,
    resourceId: resource._id,
    bookingDate,
    timeSlot,
    purpose: purpose.trim(),
    status: 'PENDING',
    activeSlotKey,
  });

  await booking.populate([
    { path: 'resourceId', select: 'name category location imageUrl isActive' },
    { path: 'studentId', select: 'name email' },
  ]);

  res.status(201).json(booking);
});

// GET /api/bookings/me — authenticated user's own bookings.
exports.getMyBookings = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const filter = { studentId: req.user.id };

  if (status) {
    const upper = String(status).toUpperCase();
    if (!VALID_STATUSES.includes(upper)) {
      throw new AppError('Invalid status filter.', 400);
    }
    filter.status = upper;
  }

  const pageNum = clampInt(page, { min: 1, max: 1000, fallback: 1 });
  const limitNum = clampInt(limit, { min: 1, max: 100, fallback: 20 });
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('resourceId', 'name category location imageUrl isActive')
      .populate('decidedBy', 'name email')
      .sort({ bookingDate: -1, timeSlot: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Booking.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
  });
});

// GET /api/bookings — ADMIN list of all bookings with filters.
exports.listAllBookings = asyncHandler(async (req, res) => {
  const { status, resourceId, date, page, limit } = req.query;
  const filter = {};

  if (status) {
    const upper = String(status).toUpperCase();
    if (!VALID_STATUSES.includes(upper)) {
      throw new AppError('Invalid status filter.', 400);
    }
    filter.status = upper;
  }
  if (resourceId) {
    if (!mongoose.isValidObjectId(resourceId)) {
      throw new AppError('Invalid resourceId filter.', 400);
    }
    filter.resourceId = resourceId;
  }
  if (date) {
    if (!isValidDateString(date)) {
      throw new AppError('date must be in YYYY-MM-DD format.', 400);
    }
    filter.bookingDate = date;
  }

  const pageNum = clampInt(page, { min: 1, max: 1000, fallback: 1 });
  const limitNum = clampInt(limit, { min: 1, max: 100, fallback: 20 });
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('studentId', 'name email')
      .populate('resourceId', 'name category location imageUrl isActive')
      .populate('decidedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Booking.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page: pageNum,
    limit: limitNum,
    totalPages: Math.max(1, Math.ceil(total / limitNum)),
  });
});

// GET /api/bookings/:id — owner or ADMIN.
exports.getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('studentId', 'name email')
    .populate('resourceId', 'name category location imageUrl isActive')
    .populate('decidedBy', 'name email');

  if (!booking) throw new AppError('Booking not found.', 404);

  const isOwner = booking.studentId._id.toString() === req.user.id;
  if (!isOwner && req.user.role !== 'ADMIN') {
    throw new AppError('Forbidden: you do not have access to this booking.', 403);
  }

  res.json(booking);
});

// PATCH /api/bookings/:id/cancel — owner STUDENT cancels an active booking, releasing the slot.
exports.cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new AppError('Booking not found.', 404);

  if (booking.studentId.toString() !== req.user.id) {
    throw new AppError('Forbidden: you can only cancel your own bookings.', 403);
  }

  const updated = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      studentId: req.user.id,
      status: { $in: ['PENDING', 'APPROVED'] },
    },
    {
      $set: { status: 'CANCELLED' },
      $unset: { activeSlotKey: '' },
    },
    { new: true }
  )
    .populate('resourceId', 'name category location imageUrl isActive')
    .populate('studentId', 'name email');

  if (!updated) {
    throw new AppError(`Cannot cancel a booking with status ${booking.status}.`, 409);
  }

  res.json(updated);
});

// PATCH /api/bookings/:id/approve — ADMIN approves a PENDING booking.
exports.approveBooking = asyncHandler(async (req, res) => {
  const adminRemarks = typeof req.body?.adminRemarks === 'string' ? req.body.adminRemarks.trim() : '';
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new AppError('Booking not found.', 404);

  if (booking.status !== 'PENDING') {
    throw new AppError(`Cannot approve a booking with status ${booking.status}.`, 409);
  }

  const resource = await Resource.findById(booking.resourceId);
  if (!resource || !resource.isActive) {
    throw new AppError('Cannot approve booking for an inactive resource.', 409);
  }

  const activeSlotKey = makeSlotKey(booking.resourceId.toString(), booking.bookingDate, booking.timeSlot);
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'PENDING' },
    {
      $set: {
        status: 'APPROVED',
        adminRemarks,
        activeSlotKey,
        decidedBy: req.user.id,
        decidedAt: new Date(),
      },
    },
    { new: true }
  )
    .populate('studentId', 'name email')
    .populate('resourceId', 'name category location imageUrl isActive')
    .populate('decidedBy', 'name email');

  if (!updated) {
    throw new AppError('Booking could not be approved because its status changed.', 409);
  }

  res.json(updated);
});

// PATCH /api/bookings/:id/reject — ADMIN rejects a PENDING or APPROVED booking, releasing the slot.
exports.rejectBooking = asyncHandler(async (req, res) => {
  const adminRemarks = typeof req.body?.adminRemarks === 'string' ? req.body.adminRemarks.trim() : '';
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new AppError('Booking not found.', 404);

  if (!['PENDING', 'APPROVED'].includes(booking.status)) {
    throw new AppError(`Cannot reject a booking with status ${booking.status}.`, 409);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: ['PENDING', 'APPROVED'] } },
    {
      $set: {
        status: 'REJECTED',
        adminRemarks,
        decidedBy: req.user.id,
        decidedAt: new Date(),
      },
      $unset: { activeSlotKey: '' },
    },
    { new: true }
  )
    .populate('studentId', 'name email')
    .populate('resourceId', 'name category location imageUrl isActive')
    .populate('decidedBy', 'name email');

  if (!updated) {
    throw new AppError('Booking could not be rejected because its status changed.', 409);
  }

  res.json(updated);
});
