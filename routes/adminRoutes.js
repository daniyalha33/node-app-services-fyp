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
  deleteUser,
  getClassPerformance,
  getTopicProgress,
  getPerformanceTrend,
  removeStudentFromClass,getAllStudents,getDashboardStats,
  getPerformanceTrendData,
  getAllTopicsProgress
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin only.' });
  }
  next();
};

// All routes are protected and admin only
router.use(protect);
router.use(authorize('admin'));

// Dashboard Overview
router.get('/dashboard/stats', isAdmin, getDashboardStats);
router.get('/dashboard/performance-trend', isAdmin, getPerformanceTrendData);
router.get('/dashboard/topic-progress', isAdmin, getAllTopicsProgress);

// Teacher management
router.get('/pending-teachers', getPendingTeachers);
router.put('/approve-teacher/:id', approveTeacher);
router.delete('/reject-teacher/:id', rejectTeacher);

// User management
router.get('/users', getAllUsers);
router.put('/deactivate-user/:id', deactivateUser);
router.put('/activate-user/:id', activateUser);
router.delete('/delete-user/:id', deleteUser);
router.get('/students', isAdmin, getAllStudents);
router.get('/class/:classId/performance', isAdmin, getClassPerformance);
router.get('/class/:classId/topic-progress', isAdmin, getTopicProgress);
router.get('/class/:classId/performance-trend', isAdmin, getPerformanceTrend);
router.delete('/class/:classId/student/:studentId', isAdmin, removeStudentFromClass);

module.exports = router;