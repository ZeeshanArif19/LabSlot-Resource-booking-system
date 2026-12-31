const express = require('express');
const {
  createBooking,
  getMyBookings,
  listAllBookings,
  getBooking,
  cancelBooking,
  approveBooking,
  rejectBooking,
} = require('../controllers/booking.controller');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Student / current-user routes (must come before /:id)
router.get('/me', getMyBookings);
router.post('/', requireRole('STUDENT'), createBooking);

// Admin routes
router.get('/', requireRole('ADMIN'), listAllBookings);
router.patch('/:id/approve', requireRole('ADMIN'), approveBooking);
router.patch('/:id/reject', requireRole('ADMIN'), rejectBooking);

// Shared / owner routes
router.get('/:id', getBooking);
router.patch('/:id/cancel', requireRole('STUDENT'), cancelBooking);

module.exports = router;
