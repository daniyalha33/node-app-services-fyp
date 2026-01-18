// controllers/testController.js
const Test = require('../models/Test');
const Class = require('../models/Class');

// Helper function to calculate grade
const _calculateGrade = (percentage) => {
  if (percentage >= 90) return 'A';
  if (percentage >= 80) return 'B';
  if (percentage >= 70) return 'C';
  if (percentage >= 60) return 'D';
  return 'F';
};

// @desc    Create a new test
// @route   POST /api/tests
// @access  Private/Teacher
exports.createTest = async (req, res) => {
  try {
    const { title, type, classId, duration, dueDate, questions, segmentationCases } = req.body;
    
    // Verify class exists and user is the teacher
    const classData = await Class.findById(classId);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can create tests'
      });
    }
    
    const test = await Test.create({
      title,
      type,
      class: classId,
      teacher: req.user.id,
      duration,
      dueDate,
      questions: type === 'mcq' ? questions : [],
      segmentationCases: type === 'segmentation' ? segmentationCases : [],
      status: 'draft'
    });
    
    await test.populate('class', 'name code');
    await test.populate('teacher', 'name email');
    
    res.status(201).json({
      success: true,
      message: 'Test created successfully',
      data: test
    });
  } catch (error) {
    console.error('Create test error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create test',
      error: error.message
    });
  }
};

// @desc    Get all tests for a class
// @route   GET /api/tests/class/:classId
// @access  Private
exports.getTestsByClass = async (req, res) => {
  try {
    const tests = await Test.find({ class: req.params.classId })
      .populate('teacher', 'name email')
      .sort({ createdAt: -1 });
    
    // Auto-close expired tests and add stats
    const testsWithStats = tests.map(test => {
      test.updateStatusBasedOnDueDate();
      const testObj = test.toObject();
      testObj.submissionCount = test.submissions.length;
      testObj.isExpired = new Date() > new Date(test.dueDate);
      return testObj;
    });
    
    // Save any status changes
    await Promise.all(
      tests
        .filter(test => test.isModified('status'))
        .map(test => test.save())
    );
    
    res.status(200).json({
      success: true,
      count: tests.length,
      data: testsWithStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tests',
      error: error.message
    });
  }
};

// @desc    Get test by ID
// @route   GET /api/tests/:id
// @access  Private
exports.getTestById = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id)
      .populate('class', 'name code teacher students')
      .populate('teacher', 'name email')
      .populate('submissions.student', 'name email');
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }
    
    // Auto-update status based on due date
    const statusChanged = test.updateStatusBasedOnDueDate();
    if (statusChanged) {
      await test.save();
    }
    
    // Check access
    const isTeacher = test.teacher._id.toString() === req.user.id;
    const isStudent = test.class.students.some(
      student => student.toString() === req.user.id
    );
    
    if (!isTeacher && !isStudent) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    // If student, hide correct answers (unless already submitted)
    if (isStudent && !isTeacher) {
      const hasSubmitted = test.submissions.some(
        sub => sub.student._id.toString() === req.user.id
      );
      
      if (!hasSubmitted && test.type === 'mcq') {
        test.questions = test.questions.map(q => ({
          ...q.toObject(),
          correctAnswer: undefined
        }));
      }
    }
    
    res.status(200).json({
      success: true,
      data: test
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch test',
      error: error.message
    });
  }
};

// @desc    Update test
// @route   PUT /api/tests/:id
// @access  Private/Teacher
exports.updateTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }
    
    // Check if user is the teacher
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can update this test'
      });
    }
    
    const { title, duration, dueDate, status, questions, segmentationCases } = req.body;
    
    if (title) test.title = title;
    if (duration) test.duration = duration;
    if (dueDate) test.dueDate = dueDate;
    if (status) test.status = status;
    if (questions) test.questions = questions;
    if (segmentationCases) test.segmentationCases = segmentationCases;
    
    await test.save();
    
    res.status(200).json({
      success: true,
      message: 'Test updated successfully',
      data: test
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update test',
      error: error.message
    });
  }
};

// @desc    Delete test
// @route   DELETE /api/tests/:id
// @access  Private/Teacher
exports.deleteTest = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id);
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }
    
    // Check if user is the teacher
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can delete this test'
      });
    }
    
    await test.deleteOne();
    
    res.status(200).json({
      success: true,
      message: 'Test deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete test',
      error: error.message
    });
  }
};

// @desc    Submit test
// @route   POST /api/tests/:id/submit
// @access  Private/Student
exports.submitTest = async (req, res) => {
  try {
    const { answers } = req.body;
    const test = await Test.findById(req.params.id);
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }
    
    try {
      // The submitTest method now handles all validation including:
      // - Status check (must be 'active')
      // - Due date check
      // - Auto-closing if expired
      // - Score calculation
      const result = await test.submitTest(req.user.id, answers);
      
      res.status(200).json({
        success: true,
        message: 'Test submitted successfully',
        data: {
          score: parseFloat(result.score.toFixed(2)),
          rawScore: result.rawScore,
          totalQuestions: result.totalQuestions,
          percentage: parseFloat(result.score.toFixed(2)), // Return as number, not string
          correctAnswers: result.rawScore, // Add for Flutter compatibility
          grade: _calculateGrade(result.score) // Add grade calculation
        }
      });
    } catch (error) {
      // Handle specific error messages
      if (error.message === 'Test already submitted') {
        return res.status(400).json({
          success: false,
          message: 'You have already submitted this test'
        });
      }
      if (error.message === 'Test is closed') {
        return res.status(400).json({
          success: false,
          message: 'This test is closed and no longer accepting submissions'
        });
      }
      if (error.message === 'Test is not yet active') {
        return res.status(400).json({
          success: false,
          message: 'This test is not yet active'
        });
      }
      if (error.message === 'Test deadline has passed') {
        return res.status(400).json({
          success: false,
          message: 'The deadline for this test has passed'
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('Submit test error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit test',
      error: error.message
    });
  }
};

// @desc    Get test results/submissions
// @route   GET /api/tests/:id/submissions
// @access  Private/Teacher
exports.getTestSubmissions = async (req, res) => {
  try {
    const test = await Test.findById(req.params.id)
      .populate('submissions.student', 'name email profileImage');
    
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Test not found'
      });
    }
    
    // Check if user is the teacher
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can view submissions'
      });
    }
    
    // Format submissions with better readability
    const formattedSubmissions = test.submissions.map(sub => ({
      student: sub.student,
      score: sub.score ? parseFloat(sub.score.toFixed(2)) : null,
      rawScore: sub.rawScore,
      totalQuestions: sub.totalQuestions,
      percentage: sub.score ? `${sub.score.toFixed(2)}%` : 'N/A',
      answers: sub.answers,
      submittedAt: sub.submittedAt,
      feedback: sub.feedback
    }));
    
    res.status(200).json({
      success: true,
      count: test.submissions.length,
      data: formattedSubmissions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch submissions',
      error: error.message
    });
  }
};

// @desc    Close expired tests (can be called by cron job)
// @route   POST /api/tests/close-expired
// @access  Private/Admin (or cron job)
exports.closeExpiredTests = async (req, res) => {
  try {
    const result = await Test.closeExpiredTests();
    
    res.status(200).json({
      success: true,
      message: 'Expired tests closed successfully',
      data: {
        modifiedCount: result.modifiedCount
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to close expired tests',
      error: error.message
    });
  }
};