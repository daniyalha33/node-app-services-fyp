const express = require('express');
const multer  = require('multer');
const router  = express.Router();

const {
  createSegmentationTest,
  updateSegmentationTest,
  deleteSegmentationTest,
  getSubmissions,
  getTestsByClass,
  getTestById,
  submitCase,
  finaliseTest,
  getCTSlice,
  getGroundTruth
} = require('../controllers/SegmentationTestcontroller');
const { protect, authorize } = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/png') return cb(null, true);
    cb(new Error('Only PNG masks are accepted'));
  }
});

router.use(protect);

// ─── Teacher ──────────────────────────────────────────────────────────────────
router.post('/',      authorize('teacher'), createSegmentationTest);
router.put('/:id',    authorize('teacher'), updateSegmentationTest);
router.delete('/:id', authorize('teacher'), deleteSegmentationTest);

// ─── Shared – specific routes BEFORE /:id ────────────────────────────────────
router.get('/class/:classId',              getTestsByClass);
router.get('/:id/submissions',             authorize('teacher'), getSubmissions);
router.get('/:id/slice/:caseIndex',        getCTSlice);
router.get('/:id/ground-truth/:caseIndex', getGroundTruth);
router.get('/:id',                         getTestById);

// ─── Student ──────────────────────────────────────────────────────────────────
router.post('/:id/submit-case/:caseIndex', authorize('student'), upload.single('mask'), submitCase);
router.post('/:id/finalise',               authorize('student'), finaliseTest);

module.exports = router;