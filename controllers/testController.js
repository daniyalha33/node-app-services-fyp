// controllers/testController.js
const Test = require('../models/Test');
const Class = require('../models/Class');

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
    
    // Add submission count for each test
    const testsWithStats = tests.map(test => {
      const testObj = test.toObject();
      testObj.submissionCount = test.submissions.length;
      return testObj;
    });
    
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
    
    // Check if test is active
    if (test.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Test is not active'
      });
    }
    
    // Check if past due date
    if (new Date() > new Date(test.dueDate)) {
      return res.status(400).json({
        success: false,
        message: 'Test deadline has passed'
      });
    }
    
    try {
      await test.submitTest(req.user.id, answers);
      
      res.status(200).json({
        success: true,
        message: 'Test submitted successfully'
      });
    } catch (error) {
      if (error.message === 'Test already submitted') {
        return res.status(400).json({
          success: false,
          message: error.message
        });
      }
      throw error;
    }
  } catch (error) {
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
    
    res.status(200).json({
      success: true,
      count: test.submissions.length,
      data: test.submissions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch submissions',
      error: error.message
    });
  }
};