// routes/aiAnalyticsRoutes.js
const express = require('express');
const router = express.Router();
const {
  getAIModelStats,
  getOrganSegmentationAccuracy,
  getTrainingHistory,
  getModelDetails,
  getCompleteAnalytics
} = require('../controllers/aiAnalyticsController');
const { protect, authorize } = require('../middleware/auth');

// Middleware to check if user is admin
const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin only.' });
  }
  next();
};

// All routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// Individual endpoints
router.get('/stats', isAdmin, getAIModelStats);
router.get('/segmentation-accuracy', isAdmin, getOrganSegmentationAccuracy);
router.get('/training-history', isAdmin, getTrainingHistory);
router.get('/model-details', isAdmin, getModelDetails);

// Combined endpoint (more efficient for dashboard)
router.get('/complete', isAdmin, getCompleteAnalytics);

module.exports = router;