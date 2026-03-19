const express = require('express');
const router  = express.Router();
const path    = require('path');
const fs      = require('fs');
const { protect } = require('../middleware/auth');
const { uploadNifti, niftiUploadMiddleware } = require('../controllers/fileController');
router.post('/upload-nifti', protect, niftiUploadMiddleware, uploadNifti);
router.get('/niftis/:filename', (req, res) => {
  const filepath = path.join(__dirname, '../uploads/niftis', req.params.filename);

  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
  fs.createReadStream(filepath).pipe(res);
});

module.exports = router;