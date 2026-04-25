const express = require('express');
const multer  = require('multer');
const router  = express.Router();

const ctrl = require('../controllers/SegmentationTestcontroller');
console.log('DEBUG: SegmentationTest controller exports:', Object.keys(ctrl));
console.log('DEBUG types:', {
  create: typeof ctrl.createSegmentationTest,
  submit: typeof ctrl.submitCase,
  preview: typeof ctrl.previewSlice
});
const { protect, authorize } = require('../middleware/auth');

// Validate controller exports to fail fast with a clear message
const _expectedHandlers = [
  'createSegmentationTest','updateSegmentationTest','deleteSegmentationTest',
  'getSubmissions','getTestsByClass','getTestById','submitCase','finaliseTest',
  'getCTSlice','getGroundTruth','previewSlice','getNiftiInfo','validateSlice'
];
_expectedHandlers.forEach(name => {
  if (typeof ctrl[name] !== 'function') {
    throw new Error(`SegmentationTest controller missing export: ${name}`);
  }
});

// Sanity checks for auth middleware
if (typeof protect !== 'function') {
  throw new Error('Auth middleware `protect` is not a function');
}
if (typeof authorize !== 'function') {
  throw new Error('Auth middleware `authorize` is not a function');
}

console.log('DEBUG: types before route registration ->', {
  protect: typeof protect,
  authorize: typeof authorize,
  createSegmentationTest: typeof ctrl.createSegmentationTest,
  submitCase: typeof ctrl.submitCase,
  previewSlice: typeof ctrl.previewSlice
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/png') return cb(null, true);
    cb(new Error('Only PNG masks are accepted'));
  }
});

router.use(protect);

// ── Teacher helpers (must be before /:id) ─────────────────────────────────
router.get('/preview-slice', protect, authorize('teacher'), ctrl.previewSlice);
router.get('/nifti-info',    protect, authorize('teacher'), ctrl.getNiftiInfo);
router.get('/validate-slice', protect, authorize('teacher'), ctrl.validateSlice);

// ─── Teacher ──────────────────────────────────────────────────────────────────
router.post('/',      authorize('teacher'), ctrl.createSegmentationTest);
router.put('/:id',    authorize('teacher'), ctrl.updateSegmentationTest);
router.delete('/:id', authorize('teacher'), ctrl.deleteSegmentationTest);

// ─── Shared – specific routes BEFORE /:id ────────────────────────────────────
router.get('/class/:classId',              ctrl.getTestsByClass);
router.get('/:id/submissions',             authorize('teacher'), ctrl.getSubmissions);
router.get('/:id/slice/:caseIndex',        ctrl.getCTSlice);
router.get('/:id/ground-truth/:caseIndex', ctrl.getGroundTruth);
router.get('/:id',                         ctrl.getTestById);

// ─── Student ──────────────────────────────────────────────────────────────────
router.post('/:id/submit-case/:caseIndex', authorize('student'), upload.single('mask'), ctrl.submitCase);
router.post('/:id/finalise',               authorize('student'), ctrl.finaliseTest);

module.exports = router;