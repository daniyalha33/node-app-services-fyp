// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect } = require('../middleware/auth');

// All user routes require authentication
router.use(protect);

// Get user profile
router.get('/profile', userController.getUserProfile);

// Update user profile
router.put('/profile', userController.updateUserProfile);

// Get user status
router.get('/status/:userId', userController.getUserStatus);

// Update user status
router.put('/status', userController.updateUserStatus);

// Clear user status
router.put('/status/clear', userController.clearUserStatus);

module.exports = router;
