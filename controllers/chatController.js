// controllers/chatController.js
const Chat = require('../models/Chat');
const User = require('../models/User');

// Get all available teachers (for students)
exports.getAvailableTeachers = async (req, res) => {
  try {
    const teachers = await User.find({
      role: 'teacher',
      isActive: true,
      isApproved: true
    }).select('name email profileImage');

    res.json({
      success: true,
      teachers
    });
  } catch (error) {
    console.error('Error fetching teachers:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch teachers'
    });
  }
};

// Get chat list for student (all teachers with chat status)
exports.getStudentChatList = async (req, res) => {
  try {
    const studentId = req.user.id;

    const teachers = await User.find({
      role: 'teacher',
      isActive: true,
      isApproved: true
    }).select('name email profileImage');

    const existingChats = await Chat.find({
      student: studentId,
      isActive: true
    }).populate('teacher', 'name email profileImage');

    const chatMap = {};
    existingChats.forEach(chat => {
      chatMap[chat.teacher._id.toString()] = {
        chatId: chat._id,
        lastMessage: chat.lastMessage?.content || '',
        lastMessageTime: chat.lastMessage?.createdAt,
        unreadCount: chat.unreadCount.student,
        hasChat: true
      };
    });

    const chatList = teachers.map(teacher => ({
      teacherId: teacher._id,
      teacherName: teacher.name,
      teacherEmail: teacher.email,
      teacherAvatar: teacher.profileImage,
      ...chatMap[teacher._id.toString()] || {
        chatId: null,
        lastMessage: '',
        lastMessageTime: null,
        unreadCount: 0,
        hasChat: false
      }
    }));

    chatList.sort((a, b) => {
      if (!a.lastMessageTime && !b.lastMessageTime) return 0;
      if (!a.lastMessageTime) return 1;
      if (!b.lastMessageTime) return -1;
      return new Date(b.lastMessageTime) - new Date(a.lastMessageTime);
    });

    res.json({
      success: true,
      chats: chatList
    });
  } catch (error) {
    console.error('Error fetching student chat list:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chat list'
    });
  }
};

// Get chat list for teacher (only students who messaged)
exports.getTeacherChatList = async (req, res) => {
  try {
    const teacherId = req.user.id;

    const chats = await Chat.find({
      teacher: teacherId,
      isActive: true
    })
    .populate('student', 'name email profileImage')
    .sort({ 'lastMessage.createdAt': -1 });

    const chatList = chats.map(chat => ({
      chatId: chat._id,
      studentId: chat.student._id,
      studentName: chat.student.name,
      studentEmail: chat.student.email,
      studentAvatar: chat.student.profileImage,
      lastMessage: chat.lastMessage?.content || '',
      lastMessageTime: chat.lastMessage?.createdAt,
      unreadCount: chat.unreadCount.teacher
    }));

    res.json({
      success: true,
      chats: chatList
    });
  } catch (error) {
    console.error('Error fetching teacher chat list:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch chat list'
    });
  }
};

// Get or create a chat
exports.getOrCreateChat = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const studentId = req.user.id;

    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can initiate chats'
      });
    }

    const teacher = await User.findOne({
      _id: teacherId,
      role: 'teacher',
      isActive: true,
      isApproved: true
    });

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    let chat = await Chat.findOne({
      student: studentId,
      teacher: teacherId
    });

    if (!chat) {
      chat = new Chat({
        student: studentId,
        teacher: teacherId,
        messages: [],
        unreadCount: { student: 0, teacher: 0 }
      });
      await chat.save();

      // Emit new chat event to teacher
      global.emitToUser(teacherId, 'chat:new', {
        chatId: chat._id,
        studentId: studentId,
        studentName: req.user.name
      });
    }

    res.json({
      success: true,
      chatId: chat._id
    });
  } catch (error) {
    console.error('Error getting/creating chat:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get or create chat'
    });
  }
};

// Get chat messages
exports.getChatMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const chat = await Chat.findById(chatId)
      .populate('student', 'name email profileImage')
      .populate('teacher', 'name email profileImage')
      .populate('messages.sender', 'name role');

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isStudent = chat.student._id.toString() === userId;
    const isTeacher = chat.teacher._id.toString() === userId;

    if (!isStudent && !isTeacher) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Mark messages as read
    await chat.markAsRead(userId, userRole);

    // Emit read event to other user
    const otherUserId = isStudent ? chat.teacher._id : chat.student._id;
    global.emitToUser(otherUserId.toString(), 'messages:read', {
      chatId: chatId,
      readBy: userId
    });

    const messages = chat.messages.map(msg => ({
      id: msg._id,
      senderId: msg.sender._id,
      senderName: msg.sender.name,
      senderRole: msg.senderRole,
      content: msg.content,
      timestamp: msg.createdAt,
      isOwn: msg.sender._id.toString() === userId
    }));

    res.json({
      success: true,
      chat: {
        id: chat._id,
        student: {
          id: chat.student._id,
          name: chat.student.name,
          avatar: chat.student.profileImage
        },
        teacher: {
          id: chat.teacher._id,
          name: chat.teacher.name,
          avatar: chat.teacher.profileImage
        },
        messages
      }
    });
  } catch (error) {
    console.error('Error fetching chat messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch messages'
    });
  }
};

// Send a message
exports.sendMessage = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { content } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message content is required'
      });
    }

    const chat = await Chat.findById(chatId)
      .populate('student', 'name email')
      .populate('teacher', 'name email');

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isStudent = chat.student._id.toString() === userId;
    const isTeacher = chat.teacher._id.toString() === userId;

    if (!isStudent && !isTeacher) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Add message
    await chat.addMessage(userId, userRole, content.trim());

    // Populate the last added message
    await chat.populate('messages.sender', 'name role');
    const lastMessage = chat.messages[chat.messages.length - 1];

    const messageData = {
      id: lastMessage._id,
      senderId: lastMessage.sender._id,
      senderName: lastMessage.sender.name,
      senderRole: lastMessage.senderRole,
      content: lastMessage.content,
      timestamp: lastMessage.createdAt,
      chatId: chatId
    };

    // Emit real-time message to the other user
    const recipientId = isStudent ? chat.teacher._id : chat.student._id;
    global.emitToUser(recipientId.toString(), 'message:new', {
      ...messageData,
      isOwn: false
    });

    // Also emit to the chat room
    global.emitToChat(chatId, 'message:received', messageData);

    // Send push notification to recipient
    const recipientName = isStudent ? chat.teacher.name : chat.student.name;
    const senderName = isStudent ? chat.student.name : chat.teacher.name;
    
    global.emitToUser(recipientId.toString(), 'notification:new', {
      type: 'chat',
      title: `New message from ${senderName}`,
      body: content.trim().substring(0, 100),
      chatId: chatId,
      senderId: userId,
      timestamp: new Date()
    });

    res.json({
      success: true,
      message: {
        ...messageData,
        isOwn: true
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message'
    });
  }
};

// Delete a chat (soft delete)
exports.deleteChat = async (req, res) => {
  try {
    const { chatId } = req.params;
    const userId = req.user.id;

    const chat = await Chat.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const isStudent = chat.student.toString() === userId;
    const isTeacher = chat.teacher.toString() === userId;

    if (!isStudent && !isTeacher) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    chat.isActive = false;
    await chat.save();

    // Emit chat deleted event
    const otherUserId = isStudent ? chat.teacher : chat.student;
    global.emitToUser(otherUserId.toString(), 'chat:deleted', {
      chatId: chatId
    });

    res.json({
      success: true,
      message: 'Chat deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting chat:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete chat'
    });
  }
};

// Get unread message count
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const query = userRole === 'student' 
      ? { student: userId, isActive: true }
      : { teacher: userId, isActive: true };

    const chats = await Chat.find(query);

    const totalUnread = chats.reduce((sum, chat) => {
      return sum + (userRole === 'student' ? chat.unreadCount.student : chat.unreadCount.teacher);
    }, 0);

    res.json({
      success: true,
      unreadCount: totalUnread
    });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unread count'
    });
  }
};