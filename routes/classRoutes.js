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
  addComment
} = require('../controllers/postController');
const {
  uploadFile,
  getFiles,
  deleteFile,
  incrementDownload
} = require('../controllers/fileController');
const { protect, authorize } = require('../middleware/auth');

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

// Post routes
router.post('/:id/posts', authorize('teacher'), createPost);
router.get('/:id/posts', getPosts);
router.delete('/:id/posts/:postId', authorize('teacher'), deletePost);
router.post('/:id/posts/:postId/comments', addComment);

// File routes
router.post('/:id/files', authorize('teacher'), uploadFile);
router.get('/:id/files', getFiles);
router.delete('/:id/files/:fileId', authorize('teacher'), deleteFile);
router.put('/:id/files/:fileId/download', incrementDownload);

module.exports = router;
