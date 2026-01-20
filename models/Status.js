// backend/models/Status.js
const mongoose = require('mongoose');

const statusSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // Each user has only one status
    },
    message: {
      type: String,
      maxlength: 150,
      default: '',
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'away', 'do-not-disturb', 'offline'],
      default: 'available',
    },
    customEmoji: {
      type: String,
      default: '',
    },
    expiresAt: {
      type: Date,
      default: null, // null means status doesn't expire
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
statusSchema.index({ user: 1 });

// Auto-remove expired statuses
statusSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Status', statusSchema);