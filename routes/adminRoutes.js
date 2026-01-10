// routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const {
  getPendingTeachers,
  approveTeacher,
  rejectTeacher,
  getAllUsers,
  deactivateUser,
  activateUser,
  deleteUser
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// All routes are protected and admin only
router.use(protect);
router.use(authorize('admin'));

// Teacher management
router.get('/pending-teachers', getPendingTeachers);
router.put('/approve-teacher/:id', approveTeacher);
router.delete('/reject-teacher/:id', rejectTeacher);

// User management
router.get('/users', getAllUsers);
router.put('/deactivate-user/:id', deactivateUser);
router.put('/activate-user/:id', activateUser);
router.delete('/delete-user/:id', deleteUser);

module.exports = router;