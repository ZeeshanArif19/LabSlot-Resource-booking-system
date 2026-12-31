const express = require('express');
const {
  listResources,
  getResource,
  getAvailability,
  createResource,
  updateResource,
  deleteResource,
} = require('../controllers/resource.controller');
const { authenticate, optionalAuthenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// Public/optional-auth browsing routes
router.get('/', optionalAuthenticate, listResources);
router.get('/:id/availability', optionalAuthenticate, getAvailability);
router.get('/:id', optionalAuthenticate, getResource);

// Admin-only management routes
router.post('/', authenticate, requireRole('ADMIN'), createResource);
router.patch('/:id', authenticate, requireRole('ADMIN'), updateResource);
router.delete('/:id', authenticate, requireRole('ADMIN'), deleteResource);

module.exports = router;
