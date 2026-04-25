// routes/classRoutes.js
const express = require('express');
const router = express.Router();
const {
  createClass,
  getTeacherClasses,
  getStudentClasses,
  getClassById,
  joinClass,
  updateClass,
  deleteClass,
  removeStudent
} = require('../controllers/classController');
const {
  createPost,
  getPosts,
  deletePost,
  addComment,
  toggleLikePost
} = require('../controllers/postController');
const {
  uploadFile,
  uploadMiddleware,
  getFiles,
  deleteFile,
  incrementDownload
} = require('../controllers/fileController');
const {getLeaderboard} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// File upload route must be before router.use(protect) and any other middleware
router.post('/:id/files', protect, uploadMiddleware, uploadFile);

// All routes require authentication
router.use(protect);

// Class routes
router.post('/', authorize('teacher'), createClass);
router.get('/teacher', authorize('teacher'), getTeacherClasses);
router.get('/student', authorize('student'), getStudentClasses);
router.post('/join', authorize('student'), (req, res, next) => {
  console.log('Join class route hit');
  joinClass(req, res, next);
});
router.get('/:id', getClassById);
router.put('/:id', authorize('teacher'), updateClass);
router.delete('/:id', authorize('teacher'), deleteClass);
router.delete('/:id/students/:studentId', authorize('teacher'), removeStudent);

// Leaderboard route (accessible to authenticated students)
router.get('/:id/leaderboard', authorize('student'), getLeaderboard);

// Post routes
router.post('/:id/posts', authorize('teacher'), createPost);
router.get('/:id/posts', getPosts);
router.delete('/:id/posts/:postId', authorize('teacher'), deletePost);
router.post('/:id/posts/:postId/comments', addComment);
// Like / Unlike post
router.post('/:id/posts/:postId/like', protect, (req, res, next) => req.user && next(), toggleLikePost);

// File routes
router.get('/:id/files', protect, getFiles);
router.delete('/:id/files/:fileId', protect, deleteFile);
router.put('/:id/files/:fileId/download', protect, incrementDownload);

module.exports = router;
