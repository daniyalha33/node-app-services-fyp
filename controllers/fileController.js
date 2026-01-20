const Class = require('../models/Class');
const cloudinary = require('../config/cloudinary');
const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configure Cloudinary storage
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    // Determine if it's a video or document
    const isVideo = file.mimetype.startsWith('video/');
    
    // Remove extension from original filename to avoid double extensions
    const nameWithoutExt = file.originalname.replace(/\.[^/.]+$/, '');
    const sanitizedName = nameWithoutExt.replace(/\s+/g, '-').replace(/[^\w\-]/g, '');
    
    return {
      folder: 'class-files',
      resource_type: isVideo ? 'video' : 'raw', // Changed from 'auto' to 'raw' for documents
      format: isVideo ? null : undefined, // Let Cloudinary keep original format for videos
      public_id: `${Date.now()}-${sanitizedName}`, // No extension here
      allowed_formats: ['jpg', 'png', 'pdf', 'doc', 'docx', 'ppt', 'pptx', 'mp4', 'mov', 'avi', 'wmv'],
    };
  },
});

// Create multer upload instance
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept documents and videos
    const allowedMimes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'video/mp4',
      'video/avi',
      'video/quicktime',
      'video/x-ms-wmv'
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, DOC, DOCX, PPT, PPTX, MP4, AVI, MOV, WMV are allowed.'));
    }
  }
});

// Export the middleware
exports.uploadMiddleware = upload.single('file');

// @desc    Upload file to class
// @route   POST /api/classes/:id/files
// @access  Private/Teacher
exports.uploadFile = async (req, res) => {
  try {
    console.log('--- FILE UPLOAD DEBUG ---');
    console.log('req.file:', req.file);
    console.log('req.body:', req.body);
    if (req.files) console.log('req.files:', req.files);
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
        debug: {
          reqFile: req.file,
          reqBody: req.body,
          reqFiles: req.files || null
        }
      });
    }

    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      // If class not found, delete uploaded file from Cloudinary
      await cloudinary.uploader.destroy(req.file.filename);
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if user is the teacher
    if (classData.teacher.toString() !== req.user.id) {
      // Delete uploaded file since user is not authorized
      await cloudinary.uploader.destroy(req.file.filename);
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can upload files'
      });
    }

    // Determine file type
    const fileType = req.file.mimetype.startsWith('video/') ? 'video' : 'document';
    
    // Calculate file size in MB
    const fileSize = (req.file.size / (1024 * 1024)).toFixed(2) + ' MB';

    // Add file to class
    classData.files.unshift({
      name: req.file.originalname,
      type: fileType,
      url: req.file.path, // Cloudinary URL
      size: fileSize,
      uploadedBy: req.user.id,
      uploadedAt: new Date() // Ensure uploadedAt is set
    });
    
    await classData.save();
    await classData.populate('files.uploadedBy', 'name email');
    
    // If document, log the URL for debugging
    if (fileType === 'document') {
      console.log('Document uploaded URL:', req.file.path);
    }
    
    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: classData.files[0]
    });
  } catch (error) {
    console.error('Upload error:', error);
    try {
      console.error('Error (JSON):', JSON.stringify(error));
    } catch (jsonErr) {
      console.error('Error could not be stringified:', jsonErr);
    }
    console.error('Error stack:', error && error.stack ? error.stack : 'No stack');
    console.error('req.file:', JSON.stringify(req.file, null, 2));
    console.error('req.body:', JSON.stringify(req.body, null, 2));
    // Try to delete the file from Cloudinary if it was uploaded
    if (req.file && req.file.filename) {
      try {
        await cloudinary.uploader.destroy(req.file.filename);
      } catch (deleteError) {
        console.error('Error deleting file from Cloudinary:', deleteError);
      }
    }
    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error: error && error.message ? error.message : error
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

    // Find the file
    const file = classData.files.id(req.params.fileId);
    
    if (!file) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    // Delete from Cloudinary
    try {
      // Extract public_id from URL
      const urlParts = file.url.split('/');
      const uploadIndex = urlParts.indexOf('upload');
      const publicIdWithExt = urlParts.slice(uploadIndex + 2).join('/');
      const publicId = publicIdWithExt.substring(0, publicIdWithExt.lastIndexOf('.'));
      
      const resourceType = file.type === 'video' ? 'video' : 'raw';
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError);
      // Continue with database deletion even if Cloudinary deletion fails
    }
    
    // Remove from database
    classData.files = classData.files.filter(
      f => f._id.toString() !== req.params.fileId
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