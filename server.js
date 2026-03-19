// server.js
require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');
const app = express();
app.use(express.json());
// Import routes
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const classRoutes = require('./routes/classRoutes');
const testRoutes = require('./routes/testRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const userRoutes = require('./routes/userRoutes');
const aiAnalyticsRoutes = require('./routes/aiAnalyticsRoutes');
const liveClassRoutes = require('./routes/liveClassRoutes');
const segmentationTestRoutes = require('./routes/segmentationTestRoutes');
const fileRoutes = require('./routes/fileRoutes');

// Connect to database
connectDB();

// Initialize express app


// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));


app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/user', userRoutes);
app.use('/api/ai-analytics', aiAnalyticsRoutes);
app.use('/api/live', liveClassRoutes);
app.use('/api/segmentation-tests', segmentationTestRoutes);
app.use('/api/files', fileRoutes);
// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'ImagingInsight API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || '*',
    methods: ["GET", "POST"],
    credentials: true
  }
});

// --- Socket.IO Real-time Logic ---
const connectedUsers = new Map(); // userId -> socket.id

io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication error: No token provided'));
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return next(new Error('Authentication error: Invalid token'));
    socket.user = decoded; // Attach user info to socket
    next();
  });
});

io.on('connection', (socket) => {
  const userId = socket.user && socket.user.id;
  if (userId) {
    connectedUsers.set(userId, socket.id);
  }

  // Join user to their own room for direct notifications
  if (userId) {
    socket.join(`user_${userId}`);
  }

  // Join chat/class rooms
  socket.on('joinRoom', (roomId) => {
    socket.join(roomId);
  });

  socket.on('leaveRoom', (roomId) => {
    socket.leave(roomId);
  });
socket.on('class:join', (classId) => {
  socket.join(`class_${classId}`);
  console.log(`Socket ${socket.id} joined class_${classId}`);
});

socket.on('class:leave', (classId) => {
  socket.leave(`class_${classId}`);
  console.log(`Socket ${socket.id} left class_${classId}`);
});
  // Real-time chat message
  socket.on('chatMessage', (data) => {
    // data: { roomId, message, senderId, ... }
    io.to(data.roomId).emit('chatMessage', data);
  });

  // Typing indicator
  socket.on('typing', (data) => {
    io.to(data.roomId).emit('typing', data);
  });

  // Read receipt
  socket.on('read', (data) => {
    io.to(data.roomId).emit('read', data);
  });

  socket.on('disconnect', () => {
    if (userId) connectedUsers.delete(userId);
  });
});

// --- Global emit helpers ---
global.emitToUser = (userId, event, payload) => {
  io.to(`user_${userId}`).emit(event, payload);
};
global.emitToChat = (roomId, event, payload) => {
  io.to(roomId).emit(event, payload);
};

// --- Start server ---
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection: ${err.message}`);
  server.close(() => process.exit(1));
});