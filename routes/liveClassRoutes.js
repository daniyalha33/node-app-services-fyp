// routes/liveClassRoutes.js

const express = require('express');
const router = express.Router();
const { RtcTokenBuilder, RtcRole } = require('agora-token');
const jwt = require('jsonwebtoken');

// Middleware to verify JWT
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

// POST /api/live/token
router.post('/token', authMiddleware, (req, res) => {
  try {
    const appId = process.env.AGORA_APP_ID;
    const appCertificate = process.env.AGORA_APP_CERTIFICATE;

    if (!appId || !appCertificate) {
      return res.status(500).json({
        success: false,
        message: 'Agora credentials not configured. Add AGORA_APP_ID and AGORA_APP_CERTIFICATE to .env'
      });
    }

    const { channelName, uid = 0 } = req.body;

    if (!channelName) {
      return res.status(400).json({ success: false, message: 'channelName is required' });
    }

    const expirationTimeInSeconds = 7200;
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    const role = req.user.role === 'teacher' || req.user.role === 'admin'
      ? RtcRole.PUBLISHER
      : RtcRole.SUBSCRIBER;

    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      channelName,
      uid,
      role,
      privilegeExpiredTs,
      privilegeExpiredTs  // agora-token requires two expiry args
    );

    res.json({
      success: true,
      token,
      appId,
      channelName,
      uid,
      role: role === RtcRole.PUBLISHER ? 'publisher' : 'subscriber'
    });
  } catch (err) {
    console.error('Token generation error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate token' });
  }
});

// POST /api/live/start
router.post('/start', authMiddleware, async (req, res) => {
  try {
    const { classId } = req.body;
    if (!classId) return res.status(400).json({ success: false, message: 'classId required' });

    const channelName = `class_${classId}`;

    console.log(`🔥 Emitting liveClassStarted to room: class_${classId}`);
    console.log(`🔥 global.emitToChat exists: ${!!global.emitToChat}`);

    if (global.emitToChat) {
      global.emitToChat(`class_${classId}`, 'liveClassStarted', {  // ✅ fixed prefix
        classId,
        channelName,
        teacherId: req.user.id,
        teacherName: req.user.name || 'Teacher',
        startedAt: new Date().toISOString(),
      });
    }

    res.json({ success: true, channelName, message: 'Live class started' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/live/end
router.post('/end', authMiddleware, async (req, res) => {
  try {
    const { classId } = req.body;
    if (!classId) return res.status(400).json({ success: false, message: 'classId required' });

    console.log(`🔥 Emitting liveClassEnded to room: class_${classId}`);

    if (global.emitToChat) {
      global.emitToChat(`class_${classId}`, 'liveClassEnded', {  // ✅ fixed prefix
        classId,
        teacherId: req.user.id,
        endedAt: new Date().toISOString(),
      });
    }

    res.json({ success: true, message: 'Live class ended' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;