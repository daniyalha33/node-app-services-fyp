// controllers/fileController.js
const Class = require('../models/Class');

// @desc    Upload file to class
// @route   POST /api/classes/:id/files
// @access  Private/Teacher
exports.uploadFile = async (req, res) => {
  try {
    const { name, type, url, size } = req.body;
    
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
        message: 'Only the class teacher can upload files'
      });
    }
    
    classData.files.unshift({
      name,
      type,
      url,
      size,
      uploadedBy: req.user.id
    });
    
    await classData.save();
    await classData.populate('files.uploadedBy', 'name email');
    
    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: classData.files[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error: error.message
    });
  }
};

// @desc    Get all files for a class
// @route   GET /api/classes/:id/files
// @access  Private
exports.getFiles = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('files.uploadedBy', 'name email');
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    res.status(200).json({
      success: true,
      count: classData.files.length,
      data: classData.files
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch files',
      error: error.message
    });
  }
};

// @desc    Delete file
// @route   DELETE /api/classes/:id/files/:fileId
// @access  Private/Teacher
exports.deleteFile = async (req, res) => {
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
        message: 'Only the class teacher can delete files'
      });
    }
    
    classData.files = classData.files.filter(
      file => file._id.toString() !== req.params.fileId
    );
    
    await classData.save();
    
    res.status(200).json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete file',
      error: error.message
    });
  }
};

// @desc    Increment download count
// @route   PUT /api/classes/:id/files/:fileId/download
// @access  Private
exports.incrementDownload = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    const file = classData.files.id(req.params.fileId);
    
    if (!file) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }
    
    file.downloads += 1;
    await classData.save();
    
    res.status(200).json({
      success: true,
      message: 'Download count incremented',
      data: file
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update download count',
      error: error.message
    });
  }
};