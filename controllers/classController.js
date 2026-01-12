// controllers/classController.js
const Class = require('../models/Class');
const User = require('../models/User');

// @desc    Create a new class
// @route   POST /api/classes
// @access  Private/Teacher
exports.createClass = async (req, res) => {
  try {
    const { name, description } = req.body;
    
    // Generate unique class code
    const code = await Class.generateClassCode();
    
    const newClass = await Class.create({
      name,
      description,
      code,
      teacher: req.user.id
    });
    
    await newClass.populate('teacher', 'name email');
    
    res.status(201).json({
      success: true,
      message: 'Class created successfully',
      data: newClass
    });
  } catch (error) {
    console.error('Create class error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create class',
      error: error.message
    });
  }
};

// @desc    Get all classes for a teacher
// @route   GET /api/classes/teacher
// @access  Private/Teacher
exports.getTeacherClasses = async (req, res) => {
  try {
    const classes = await Class.find({ teacher: req.user.id })
      .populate('teacher', 'name email')
      .populate('students', 'name email')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: classes.length,
      data: classes
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch classes',
      error: error.message
    });
  }
};

// @desc    Get all classes for a student
// @route   GET /api/classes/student
// @access  Private/Student
exports.getStudentClasses = async (req, res) => {
  try {
    const classes = await Class.find({ students: req.user.id })
      .populate('teacher', 'name email')
      .sort({ createdAt: -1 });
    
    res.status(200).json({
      success: true,
      count: classes.length,
      data: classes
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch classes',
      error: error.message
    });
  }
};

// @desc    Get class by ID
// @route   GET /api/classes/:id
// @access  Private
exports.getClassById = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('teacher', 'name email profileImage')
      .populate('students', 'name email profileImage')
      .populate('posts.author', 'name email profileImage')
      .populate('files.uploadedBy', 'name email');
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if user has access to this class
    const isTeacher = classData.teacher._id.toString() === req.user.id;
    const isStudent = classData.students.some(
      student => student._id.toString() === req.user.id
    );
    
    if (!isTeacher && !isStudent) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }
    
    res.status(200).json({
      success: true,
      data: classData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch class',
      error: error.message
    });
  }
};

// @desc    Join class with code
// @route   POST /api/classes/join
// @access  Private/Student
exports.joinClass = async (req, res) => {
  try {
    console.log('Request body:', req.body);
    const { code } = req.body;
    console.log('Join class code:', code);
    const classData = await Class.findOne({ code: code.toUpperCase() });
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Invalid class code'
      });
    }
    
    // Check if already enrolled
    if (classData.students.includes(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: 'Already enrolled in this class'
      });
    }
    
    await classData.addStudent(req.user.id);
    await classData.populate('teacher', 'name email');
    
    res.status(200).json({
      success: true,
      message: 'Successfully joined class',
      data: classData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to join class',
      error: error.message
    });
  }
};

// @desc    Update class
// @route   PUT /api/classes/:id
// @access  Private/Teacher
exports.updateClass = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if user is the teacher
    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can update this class'
      });
    }
    
    const { name, description } = req.body;
    
    if (name) classData.name = name;
    if (description) classData.description = description;
    
    await classData.save();
    
    res.status(200).json({
      success: true,
      message: 'Class updated successfully',
      data: classData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update class',
      error: error.message
    });
  }
};

// @desc    Delete class
// @route   DELETE /api/classes/:id
// @access  Private/Teacher
exports.deleteClass = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if user is the teacher
    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can delete this class'
      });
    }
    
    await classData.deleteOne();
    
    res.status(200).json({
      success: true,
      message: 'Class deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete class',
      error: error.message
    });
  }
};

// @desc    Remove student from class
// @route   DELETE /api/classes/:id/students/:studentId
// @access  Private/Teacher
exports.removeStudent = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if user is the teacher
    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can remove students'
      });
    }
    
    await classData.removeStudent(req.params.studentId);
    
    res.status(200).json({
      success: true,
      message: 'Student removed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to remove student',
      error: error.message
    });
  }
};