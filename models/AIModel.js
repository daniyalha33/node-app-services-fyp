// models/AIModel.js
const mongoose = require('mongoose');

const organAccuracySchema = new mongoose.Schema({
  organName: {
    type: String,
    required: true
  },
  displayName: {
    type: String,
    required: true
  },
  accuracy: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  diceScore: {
    type: Number,
    min: 0,
    max: 1
  },
  predictionVolume: Number, // in voxels
  groundTruthVolume: Number, // in voxels
  volumeAccuracy: Number // percentage accuracy of volume prediction
});

const trainingMetricsSchema = new mongoose.Schema({
  epoch: Number,
  trainLoss: Number,
  valLoss: Number,
  learningRate: Number,
  duration: Number // in seconds
});

const aiModelSchema = new mongoose.Schema({
  modelName: {
    type: String,
    required: true,
    unique: true
  },
  architecture: {
    type: String,
    required: true,
    enum: ['UNet-3D', 'ResNet', 'VNet', 'SegResNet', 'Other']
  },
  version: {
    type: String,
    default: '1.0.0'
  },
  dataset: {
    name: {
      type: String,
      required: true
    },
    trainingScans: {
      type: Number,
      required: true
    },
    validationScans: {
      type: Number,
      required: true
    },
    testScans: Number,
    totalPatches: Number
  },
  performance: {
    overallAccuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    processingSpeed: {
      type: Number, // in seconds per scan
      required: true
    },
    totalPredictions: {
      type: Number,
      default: 0
    },
    successRate: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  organSegmentation: [organAccuracySchema],
  trainingHistory: [trainingMetricsSchema],
  bestValidationLoss: {
    type: Number,
    required: true
  },
  finalTrainingLoss: Number,
  modelSize: {
    type: Number, // in MB
    required: true
  },
  totalEpochs: {
    type: Number,
    required: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  checkpointPath: String,
  notes: String
}, {
  timestamps: true
});

// Index for faster queries
aiModelSchema.index({ modelName: 1, isActive: 1 });
aiModelSchema.index({ 'performance.overallAccuracy': -1 });

// Virtual for average dice score
aiModelSchema.virtual('averageDiceScore').get(function() {
  if (!this.organSegmentation || this.organSegmentation.length === 0) return 0;
  const sum = this.organSegmentation.reduce((acc, organ) => acc + organ.diceScore, 0);
  return (sum / this.organSegmentation.length).toFixed(4);
});

module.exports = mongoose.model('AIModel', aiModelSchema);