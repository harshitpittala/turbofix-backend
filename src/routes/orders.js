/**
 * routes/orders.js
 */

const express = require('express');
const { body, param } = require('express-validator');
const router  = express.Router();

const {
  createOrder, getOrders, getOrderById, updateOrderStatus,
  updateOrder, deleteOrderImage, addOrderImages, trackOrder, exportOrders,
  sendPickupEmail, getWorkDoneCount,
} = require('../controllers/orderController');
const { sendBookingConfirmation, sendAdminNotification } = require('../services/emailService');

const { authenticate, authorizeAdmin, authorizeStaff, authorizeAdminOrTelecaller } = require('../middleware/auth');
const { bookingLimiter } = require('../middleware/rateLimiter');
const validate  = require('../middleware/validate');
const upload    = require('../config/multer');

// ── Public endpoints ──────────────────────────────────────────────────────────

// GET /api/orders/track/:orderId  — customer order tracking
router.get('/track/:orderId', trackOrder);

// POST /api/orders/test-email  — admin-only Resend test (no DB write)
// Body: { "email": "you@example.com" }
// Sends both customer confirmation + admin notification to the given email address.
router.post('/test-email', authenticate, authorizeAdmin, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ success: false, message: 'email required in body' });

  const testPayload = {
    orderId:       'TFX-TEST01',
    customerName:  'Test User',
    customerPhone: '+91 98765 43210',
    customerEmail: email,
    deviceBrand:   'Samsung',
    deviceModel:   'Galaxy S24',
    services:      ['Screen Replacement'],
    pickupAddress: '11-1-441, Aghapura, Nampally, Hyderabad',
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledTime: '10:00 AM – 12:00 PM',
    serviceType:   'pickup',
  };

  try {
    // Test both email types simultaneously
    await Promise.all([
      sendBookingConfirmation(testPayload),
      sendAdminNotification({ ...testPayload, customerEmail: email }),
    ]);
    res.json({
      success: true,
      message: `Test emails sent via Resend to ${email} — check inbox for both customer confirmation and admin notification`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/orders  — customer creates order (booking form)
const createRules = [
  body('customer_name').trim().notEmpty().withMessage('Customer name required'),
  body('customer_phone').trim().notEmpty().withMessage('Phone required'),
  body('device_brand').trim().notEmpty().withMessage('Device brand required'),
  body('device_model').trim().notEmpty().withMessage('Device model required'),
  body('services').notEmpty().withMessage('At least one service required'),
  body('service_type').isIn(['walk-in','pickup']).withMessage('Invalid service type'),
];
router.post('/', bookingLimiter, upload.array('images', 5), createRules, validate, createOrder);

// ── Admin endpoints ───────────────────────────────────────────────────────────

// POST /api/orders/manual — owner or telecaller creates an order directly from the CRM
router.post('/manual', authenticate, authorizeAdminOrTelecaller, createRules, validate, createOrder);

// GET /api/orders/export  (owner-only — contains pricing)
router.get('/export', authenticate, authorizeAdmin, exportOrders);

// GET /api/orders/workdone-count  (owner-only — used by the Analysis page)
router.get('/workdone-count', authenticate, authorizeAdmin, getWorkDoneCount);

// GET /api/orders  (owner or telecaller — telecaller response has pricing stripped)
router.get('/', authenticate, authorizeAdminOrTelecaller, getOrders);

// GET /api/orders/:id  (admin/telecaller/technician can view; pricing stripped for telecaller)
router.get('/:id', authenticate, authorizeStaff, getOrderById);

// PATCH /api/orders/:id/status
const statusRules = [
  body('status').notEmpty().withMessage('Status required'),
];
router.patch('/:id/status', authenticate, authorizeStaff, statusRules, validate, updateOrderStatus);

// PATCH /api/orders/:id  (owner — full update; telecaller — operational fields only, no pricing)
router.patch('/:id', authenticate, authorizeAdminOrTelecaller, updateOrder);

// POST /api/orders/:id/pickup-email  (owner or telecaller — sends "device picked up" mail to customer)
router.post('/:id/pickup-email', authenticate, authorizeAdminOrTelecaller, sendPickupEmail);

// POST /api/orders/:id/images
router.post('/:id/images', authenticate, authorizeAdmin, upload.array('images', 5), addOrderImages);

// DELETE /api/orders/:orderId/images/:imageId
router.delete('/:id/images/:imageId', authenticate, authorizeAdmin, deleteOrderImage);

module.exports = router;
