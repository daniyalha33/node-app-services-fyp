// controllers/aiAnalyticsController.js
const AIModel = require('../models/AIModel');

// Get AI model analytics overview
exports.getAIModelStats = async (req, res) => {
  try {
    const model = await AIModel.findOne({ isActive: true }).sort({ lastUpdated: -1 });

    if (!model) {
      return res.status(404).json({
        success: false,
        message: 'No active AI model found'
      });
    }

    // Format the response
    const stats = {
      modelAccuracy: {
        value: `${model.performance.overallAccuracy}%`,
        label: 'Model Accuracy',
        color: 'green'
      },
      processingSpeed: {
        value: `${model.performance.processingSpeed}s`,
        label: 'Processing Speed',
        color: 'blue'
      },
      predictionsMade: {
        value: model.performance.totalPredictions.toLocaleString(),
        label: 'Predictions Made',
        color: 'purple'
      },
      successRate: {
        value: `${model.performance.successRate}%`,
        label: 'Success Rate',
        color: 'amber'
      }
    };

    res.json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('Error fetching AI model stats:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Get organ segmentation accuracy
exports.getOrganSegmentationAccuracy = async (req, res) => {
  try {
    const model = await AIModel.findOne({ isActive: true }).sort({ lastUpdated: -1 });

    if (!model) {
      return res.status(404).json({
        success: false,
        message: 'No active AI model found'
      });
    }

    // Sort by accuracy and format for chart
    const segmentationData = model.organSegmentation
      .map(organ => ({
        organ: organ.displayName,
        accuracy: organ.accuracy,
        diceScore: organ.diceScore,
        volumeAccuracy: organ.volumeAccuracy
      }))
      .sort((a, b) => b.accuracy - a.accuracy);

    res.json({
      success: true,
      data: segmentationData
    });

  } catch (error) {
    console.error('Error fetching organ segmentation:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Get training history/progression
exports.getTrainingHistory = async (req, res) => {
  try {
    const model = await AIModel.findOne({ isActive: true }).sort({ lastUpdated: -1 });

    if (!model) {
      return res.status(404).json({
        success: false,
        message: 'No active AI model found'
      });
    }

    const trainingData = model.trainingHistory.map(record => ({
      epoch: record.epoch,
      trainLoss: record.trainLoss,
      valLoss: record.valLoss,
      learningRate: record.learningRate
    }));

    res.json({
      success: true,
      data: trainingData
    });

  } catch (error) {
    console.error('Error fetching training history:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Get model details
exports.getModelDetails = async (req, res) => {
  try {
    const model = await AIModel.findOne({ isActive: true }).sort({ lastUpdated: -1 });

    if (!model) {
      return res.status(404).json({
        success: false,
        message: 'No active AI model found'
      });
    }

    const details = {
      modelName: model.modelName,
      architecture: model.architecture,
      version: model.version,
      lastUpdated: model.lastUpdated.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      }),
      trainingDataset: `${model.dataset.trainingScans.toLocaleString()} scans`,
      validationSet: `${model.dataset.validationScans.toLocaleString()} scans`,
      testSet: model.dataset.testScans ? `${model.dataset.testScans.toLocaleString()} scans` : 'N/A',
      totalPatches: model.dataset.totalPatches,
      modelSize: `${model.modelSize} MB`,
      totalEpochs: model.totalEpochs,
      bestValLoss: model.bestValidationLoss.toFixed(4),
      finalTrainLoss: model.finalTrainingLoss.toFixed(4),
      averageDiceScore: model.averageDiceScore,
      datasetName: model.dataset.name
    };

    res.json({
      success: true,
      details
    });

  } catch (error) {
    console.error('Error fetching model details:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Get complete analytics (all data in one call)
exports.getCompleteAnalytics = async (req, res) => {
  try {
    const model = await AIModel.findOne({ isActive: true }).sort({ lastUpdated: -1 });

    if (!model) {
      return res.status(404).json({
        success: false,
        message: 'No active AI model found'
      });
    }

    res.json({
      success: true,
      data: {
        stats: {
          modelAccuracy: {
            value: `${model.performance.overallAccuracy}%`,
            label: 'Model Accuracy',
            color: 'green'
          },
          processingSpeed: {
            value: `${model.performance.processingSpeed}s`,
            label: 'Processing Speed',
            color: 'blue'
          },
          predictionsMade: {
            value: model.performance.totalPredictions.toLocaleString(),
            label: 'Predictions Made',
            color: 'purple'
          },
          successRate: {
            value: `${model.performance.successRate}%`,
            label: 'Success Rate',
            color: 'amber'
          }
        },
        segmentationAccuracy: model.organSegmentation
          .map(organ => ({
            organ: organ.displayName,
            accuracy: organ.accuracy,
            diceScore: organ.diceScore
          }))
          .sort((a, b) => b.accuracy - a.accuracy),
        modelDetails: {
          modelName: model.modelName,
          architecture: model.architecture,
          lastUpdated: model.lastUpdated.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
          }),
          trainingDataset: `${model.dataset.trainingScans.toLocaleString()} scans`,
          validationSet: `${model.dataset.validationScans.toLocaleString()} scans`,
          datasetName: model.dataset.name,
          averageDiceScore: model.averageDiceScore
        }
      }
    });

  } catch (error) {
    console.error('Error fetching complete analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};