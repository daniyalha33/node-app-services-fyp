const Class = require('../models/Class');
const cloudinary = require('../config/cloudinary');
const multer = require('multer');
const streamifier = require('streamifier');
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const fs   = require('fs');
const { v4: uuidv4 } = require('uuid');
const NIFTI_DIR = path.join(__dirname, '../uploads/niftis');
if (!fs.existsSync(NIFTI_DIR)) {
  fs.mkdirSync(NIFTI_DIR, { recursive: true });
}
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);
// ── Multer for class files (docs + videos) ────────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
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

exports.uploadMiddleware = upload.single('file');

// ── Multer for NIfTI files ────────────────────────────────────────────────────
const niftiUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB to be safe
  fileFilter: (_req, file, cb) => {
    if (file.originalname.endsWith('.nii') || file.originalname.endsWith('.nii.gz')) {
      return cb(null, true);
    }
    cb(new Error('Only .nii or .nii.gz files are accepted'));
  }
});

exports.niftiUploadMiddleware = niftiUpload.single('file');

// ── Shared Cloudinary helper ──────────────────────────────────────────────────
function uploadBufferToCloudinary(buffer, options = {}) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// NIfTI UPLOAD
// @desc    Upload a NIfTI file (.nii / .nii.gz) to Cloudinary
// @route   POST /api/files/upload-nifti
// @access  Teacher (protected)
// ─────────────────────────────────────────────────────────────────────────────
exports.uploadNifti = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const ext      = req.file.originalname.endsWith('.nii.gz') ? '.nii.gz' : '.nii';
    const filename = `${uuidv4()}${ext}`;
    const filepath = path.join(NIFTI_DIR, filename);

    fs.writeFileSync(filepath, req.file.buffer);

    const url = `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/files/niftis/${filename}`;

    console.log(`NIfTI saved: ${req.file.originalname} → ${filename}`);

    res.status(200).json({ success: true, url, filename });
  } catch (error) {
    console.error('NIfTI upload error:', error);
    res.status(500).json({ success: false, message: 'Upload failed', error: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// CLASS FILE UPLOAD
// @desc    Upload file (doc / video) to a class
// @route   POST /api/classes/:id/files
// @access  Teacher (protected)
// ─────────────────────────────────────────────────────────────────────────────
exports.uploadFile = async (req, res) => {
  try {
    console.log('--- FILE UPLOAD DEBUG ---');
    console.log('req.file:', req.file);
    console.log('req.body:', req.body);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
        debug: { reqFile: req.file, reqBody: req.body }
      });
    }

    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can upload files'
      });
    }

    const isVideo      = req.file.mimetype.startsWith('video/');
    const resourceType = isVideo ? 'video' : 'raw';

    const nameWithoutExt = req.file.originalname.replace(/\.[^/.]+$/, '');
    const sanitizedName  = nameWithoutExt.replace(/\s+/g, '-').replace(/[^\w\-]/g, '');
    const publicId       = `${Date.now()}-${sanitizedName}`;

    const result = await uploadBufferToCloudinary(req.file.buffer, {
      folder:        'class-files',
      resource_type: resourceType,
      public_id:     publicId,
    });

    const fileSize = (req.file.size / (1024 * 1024)).toFixed(2) + ' MB';

    classData.files.unshift({
      name:         req.file.originalname,
      type:         isVideo ? 'video' : 'document',
      url:          result.secure_url || result.url,
      size:         fileSize,
      uploadedBy:   req.user.id,
      uploadedAt:   new Date(),
      publicId:     result.public_id || publicId,
      resourceType: resourceType
    });

    await classData.save();
    await classData.populate('files.uploadedBy', 'name email');

    if (!isVideo) {
      console.log('Document uploaded URL:', result.secure_url || result.url);
    }

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data:    classData.files[0]
    });
  } catch (error) {
    console.error('Upload error:', error);

    const attemptedPublicId = req.file && (req.file.publicId || req.file.filename);
    if (attemptedPublicId) {
      try {
        await cloudinary.uploader.destroy(attemptedPublicId, {
          resource_type: req.file && req.file.resourceType ? req.file.resourceType : 'raw'
        });
      } catch (deleteError) {
        console.error('Error deleting file from Cloudinary:', deleteError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error:   error && error.message ? error.message : error
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET CLASS FILES
// @desc    Get all files for a class
// @route   GET /api/classes/:id/files
// @access  Protected
// ─────────────────────────────────────────────────────────────────────────────
exports.getFiles = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('files.uploadedBy', 'name email');

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    res.status(200).json({
      success: true,
      count:   classData.files.length,
      data:    classData.files
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch files',
      error:   error.message
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE CLASS FILE
// @desc    Delete a file from a class
// @route   DELETE /api/classes/:id/files/:fileId
// @access  Teacher (protected)
// ─────────────────────────────────────────────────────────────────────────────
exports.deleteFile = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can delete files'
      });
    }

    const file = classData.files.id(req.params.fileId);

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    // Delete from Cloudinary
    try {
      const publicId = file.publicId || (() => {
        try {
          const urlParts    = file.url.split('/');
          const uploadIndex = urlParts.indexOf('upload');
          const pubIdWithExt = urlParts.slice(uploadIndex + 2).join('/');
          return pubIdWithExt.substring(0, pubIdWithExt.lastIndexOf('.'));
        } catch (e) {
          return null;
        }
      })();

      const resourceType = file.resourceType || (file.type === 'video' ? 'video' : 'raw');

      if (publicId) {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      }
    } catch (cloudinaryError) {
      console.error('Error deleting from Cloudinary:', cloudinaryError);
      // Continue with DB deletion even if Cloudinary fails
    }

    classData.files = classData.files.filter(
      f => f._id.toString() !== req.params.fileId
    );

    await classData.save();

    res.status(200).json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete file',
      error:   error.message
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// INCREMENT DOWNLOAD COUNT
// @desc    Increment file download counter
// @route   PUT /api/classes/:id/files/:fileId/download
// @access  Protected
// ─────────────────────────────────────────────────────────────────────────────
exports.incrementDownload = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    const file = classData.files.id(req.params.fileId);

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    file.downloads += 1;
    await classData.save();

    res.status(200).json({
      success: true,
      message: 'Download count incremented',
      data:    file
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update download count',
      error:   error.message
    });
  }
};