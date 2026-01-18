// routes/chatRoutes.js
const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { protect, authorize } = require('../middleware/auth');
// Your auth middleware

// All routes require authentication
router.use(protect);

// Get available teachers (for students only)
router.get('/teachers', chatController.getAvailableTeachers);

// Get chat list based on role
router.get('/list', (req, res, next) => {
  if (req.user.role === 'student') {
    chatController.getStudentChatList(req, res, next);
  } else if (req.user.role === 'teacher') {
    chatController.getTeacherChatList(req, res, next);
  } else {
    res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }
});

// Get or create chat with teacher (students only)
router.post('/start/:teacherId', chatController.getOrCreateChat);

// Get chat messages
router.get('/:chatId/messages', chatController.getChatMessages);

// Send message
router.post('/:chatId/message', chatController.sendMessage);

// Delete chat
router.delete('/:chatId', chatController.deleteChat);

// Get unread count
router.get('/unread/count', chatController.getUnreadCount);

module.exports = router;