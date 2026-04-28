// backend/controllers/userController.js
const User = require('../models/User');
const Class = require('../models/Class');
const Test = require('../models/Test');
const SegmentationTest = require('../models/SegmentationTest');
const Status = require('../models/Status');

// Get user profile with stats
exports.getUserProfile = async (req, res) => {
  try {
    const userId = req.user.id; // From auth middleware
    console.log('getUserProfile called for userId:', userId);

    // Get user data
    const user = await User.findById(userId).select('-password');
    console.log('User found:', user);
    if (!user) {
      console.log('User not found for id:', userId);
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Get user's status
    let status = await Status.findOne({ user: userId });
    console.log('Status found:', status);
    if (!status) {
      // Create default status if it doesn't exist
      status = await Status.create({
        user: userId,
        message: '',
        availability: 'available',
      });
    }

    // Get classes enrolled
    const classes = await Class.find({ students: userId }).select('name code');
    console.log('Classes enrolled:', classes);

    // Get all tests for user's classes
    const classIds = classes.map(c => c._id);
    const tests = await Test.find({ class: { $in: classIds } });
    console.log('Tests found:', tests);

    // Get all segmentation tests for user's classes
    const segmentationTests = await SegmentationTest.find({ class: { $in: classIds } });
    console.log('Segmentation tests found:', segmentationTests.length);

    // Calculate test stats
    let testTotalPoints = 0;
    let testAssessmentsCompleted = 0;
    let testTotalScoreSum = 0;

    tests.forEach(test => {
      const submission = test.submissions.find(
        sub => sub.student.toString() === userId
      );
      if (submission) {
        testTotalPoints += submission.score;
        testAssessmentsCompleted++;
        testTotalScoreSum += submission.score;
      }
    });

    const testAverageScore = testAssessmentsCompleted > 0 
      ? Math.round(testTotalScoreSum / testAssessmentsCompleted) 
      : 0;    // Calculate segmentation test stats
    let segmentationTotalPoints = 0;
    let segmentationTestsCompleted = 0;
    let segmentationTotalAccuracy = 0;

    segmentationTests.forEach(segTest => {
      const submission = segTest.submissions.find(
        sub => sub.student.toString() === userId
      );
      if (submission) {
        // Calculate accuracy from caseResults using diceScore
        let accuracy = 0;
        if (submission.caseResults && submission.caseResults.length > 0) {
          const attemptedCases = submission.caseResults.filter(cr => cr.attempted);
          if (attemptedCases.length > 0) {
            const avgDice = attemptedCases.reduce((sum, result) => sum + (result.diceScore || 0), 0) / attemptedCases.length;
            accuracy = Math.round(avgDice);
          }
        }
        segmentationTotalPoints += accuracy;
        segmentationTestsCompleted++;
        segmentationTotalAccuracy += accuracy;
      }
    });

    const segmentationAverageAccuracy = segmentationTestsCompleted > 0 
      ? Math.round(segmentationTotalAccuracy / segmentationTestsCompleted) 
      : 0;

    // Combined stats
    const totalPoints = testTotalPoints + segmentationTotalPoints;
    const totalAssessmentsCompleted = testAssessmentsCompleted + segmentationTestsCompleted;
    const averageScore = totalAssessmentsCompleted > 0 
      ? Math.round((testTotalScoreSum + segmentationTotalAccuracy) / totalAssessmentsCompleted)
      : 0;

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        isActive: user.isActive,
        lastLogin: user.lastLogin,
      },      status: {
        message: status.message,
        availability: status.availability,
        customEmoji: status.customEmoji,
      },
      stats: {
        // Combined scores
        totalPoints,
        classesEnrolled: classes.length,
        assessmentsCompleted: totalAssessmentsCompleted,
        averageScore,
        
        // Test-specific stats
        tests: {
          completed: testAssessmentsCompleted,
          totalScore: testTotalPoints,
          averageScore: testAverageScore,
        },
        
        // Segmentation test-specific stats
        segmentationTests: {
          completed: segmentationTestsCompleted,
          totalAccuracy: segmentationTotalPoints,
          averageAccuracy: segmentationAverageAccuracy,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Update user status
exports.updateUserStatus = async (req, res) => {
  try {
    const userId = req.user.id;
    const { message, availability, customEmoji, expiresIn } = req.body;

    let expiresAt = null;
    if (expiresIn) {
      // expiresIn should be in minutes
      expiresAt = new Date(Date.now() + expiresIn * 60 * 1000);
    }

    let status = await Status.findOne({ user: userId });

    if (!status) {
      status = await Status.create({
        user: userId,
        message: message || '',
        availability: availability || 'available',
        customEmoji: customEmoji || '',
        expiresAt,
      });
    } else {
      status.message = message !== undefined ? message : status.message;
      status.availability = availability || status.availability;
      status.customEmoji = customEmoji !== undefined ? customEmoji : status.customEmoji;
      status.expiresAt = expiresAt;
      await status.save();
    }

    res.json({
      success: true,
      message: 'Status updated successfully',
      status: {
        message: status.message,
        availability: status.availability,
        customEmoji: status.customEmoji,
        expiresAt: status.expiresAt,
      },
    });
  } catch (error) {
    console.error('Error updating status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Get user status
exports.getUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;

    const status = await Status.findOne({ user: userId });

    if (!status) {
      return res.json({
        success: true,
        status: {
          message: '',
          availability: 'available',
          customEmoji: '',
        },
      });
    }

    res.json({
      success: true,
      status: {
        message: status.message,
        availability: status.availability,
        customEmoji: status.customEmoji,
      },
    });
  } catch (error) {
    console.error('Error fetching status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Clear user status
exports.clearUserStatus = async (req, res) => {
  try {
    const userId = req.user.id;

    await Status.findOneAndUpdate(
      { user: userId },
      {
        message: '',
        availability: 'available',
        customEmoji: '',
        expiresAt: null,
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'Status cleared successfully',
    });
  } catch (error) {
    console.error('Error clearing status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Update user profile
exports.updateUserProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, profileImage } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (profileImage) updateData.profileImage = profileImage;

    const user = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};