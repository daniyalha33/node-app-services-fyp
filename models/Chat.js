// models/Chat.js
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderRole: {
    type: String,
    enum: ['student', 'teacher'],
    required: true
  },
  content: {
    type: String,
    required: true,
    trim: true
  },
  readBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const chatSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  messages: [messageSchema],
  lastMessage: {
    content: String,
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: Date
  },
  unreadCount: {
    student: {
      type: Number,
      default: 0
    },
    teacher: {
      type: Number,
      default: 0
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for faster queries
chatSchema.index({ student: 1, teacher: 1 }, { unique: true });
chatSchema.index({ 'lastMessage.createdAt': -1 });
chatSchema.index({ student: 1, isActive: 1 });
chatSchema.index({ teacher: 1, isActive: 1 });

// Method to add a new message
chatSchema.methods.addMessage = function(senderId, senderRole, content) {
  const message = {
    sender: senderId,
    senderRole: senderRole,
    content: content,
    readBy: [senderId],
    createdAt: new Date()
  };

  this.messages.push(message);
  
  // Update last message
  this.lastMessage = {
    content: content,
    sender: senderId,
    createdAt: message.createdAt
  };

  // Update unread count
  if (senderRole === 'student') {
    this.unreadCount.teacher += 1;
  } else {
    this.unreadCount.student += 1;
  }

  return this.save();
};

// Method to mark messages as read
chatSchema.methods.markAsRead = function(userId, userRole) {
  const unreadMessages = this.messages.filter(msg => 
    !msg.readBy.includes(userId) && msg.sender.toString() !== userId.toString()
  );

  unreadMessages.forEach(msg => {
    msg.readBy.push(userId);
  });

  // Reset unread count for this user
  if (userRole === 'student') {
    this.unreadCount.student = 0;
  } else {
    this.unreadCount.teacher = 0;
  }

  return this.save();
};

module.exports = mongoose.model('Chat', chatSchema);