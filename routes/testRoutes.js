// routes/testRoutes.js
const express = require('express');
const router = express.Router();
const {
  createTest,
  getTestsByClass,
  getTestById,
  updateTest,
  deleteTest,
  submitTest,
  getTestSubmissions
} = require('../controllers/testController');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// Test CRUD
router.post('/', authorize('teacher'), createTest);
router.get('/class/:classId', getTestsByClass);
router.get('/:id', getTestById);
router.put('/:id', authorize('teacher'), updateTest);
router.delete('/:id', authorize('teacher'), deleteTest);

// Student submission
router.post('/:id/submit', authorize('student'), submitTest);

// Teacher viewing submissions
router.get('/:id/submissions', authorize('teacher'), getTestSubmissions);

module.exports = router;