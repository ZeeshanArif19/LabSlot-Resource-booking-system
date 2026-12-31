const mongoose = require('mongoose');
const { FIXED_SLOTS } = require('../utils/slots');

const bookingSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'studentId is required'],
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: [true, 'resourceId is required'],
    },
    bookingDate: {
      type: String,
      required: [true, 'bookingDate is required'],
    },
    timeSlot: {
      type: String,
      enum: { values: FIXED_SLOTS, message: '{VALUE} is not a valid slot' },
      required: [true, 'timeSlot is required'],
    },
    purpose: {
      type: String,
      required: [true, 'Purpose is required'],
      trim: true,
      maxlength: [500, 'Purpose must be at most 500 characters'],
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
    },
    adminRemarks: {
      type: String,
      default: '',
      trim: true,
    },
    activeSlotKey: {
      type: String,
      default: undefined,
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Enforce: each resource can have only one active (PENDING/APPROVED) booking per time slot.
// Using a partial unique index ensures released bookings (unset/null) never collide.
bookingSchema.index(
  { activeSlotKey: 1 },
  {
    unique: true,
    partialFilterExpression: { activeSlotKey: { $type: 'string' } },
  }
);

bookingSchema.index({ studentId: 1, bookingDate: 1, timeSlot: 1 });
bookingSchema.index({ resourceId: 1, bookingDate: 1, status: 1 });

module.exports = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
