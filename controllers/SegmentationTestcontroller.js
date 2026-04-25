// controllers/segmentationTestController.js
const SegmentationTest = require('../models/segmentationTest');
const Class = require('../models/Class');
const FormData = require('form-data');
const fetch = require('node-fetch'); // or use axios if already in your project

// ── Config ───────────────────────────────────────────────────────────────────
// FastAPI scoring microservice base URL – set via environment variable
const FASTAPI_URL = process.env.FASTAPI_URL || 'http://localhost:8000';

// ─────────────────────────────────────────────────────────────────────────────
// TEACHER ROUTES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @desc    Create a segmentation test
 * @route   POST /api/segmentation-tests
 * @access  Teacher
 *
 * Expected body:
 * {
 *   title, instructions, classId, duration, dueDate,
 *   segmentationCases: [
 *     { description, organLabel, niftiFileUrl, labelFileUrl, sliceNum, axis, referenceThumbnailUrl }
 *   ]
 * }
 */
exports.createSegmentationTest = async (req, res) => {
  try {
    const {
      title,
      instructions,
      classId,
      duration,
      dueDate,
      segmentationCases
    } = req.body;

    // Verify class ownership
    const classData = await Class.findById(classId);
    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }
    if (classData.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the class teacher can create tests'
      });
    }

    // Validate each case has required NIfTI fields
    if (!segmentationCases || segmentationCases.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one segmentation case is required'
      });
    }

    // Fix 8c: validate each case before saving
    for (const [i, c] of (segmentationCases || []).entries()) {
      if (!Number.isInteger(c.sliceNum) || c.sliceNum < 0) {
        return res.status(400).json({
          success: false,
          message: `Case ${i + 1}: sliceNum must be a non-negative integer`
        });
      }
      if (![0, 1, 2].includes(c.axis)) {
        return res.status(400).json({
          success: false,
          message: `Case ${i + 1}: axis must be 0, 1, or 2`
        });
      }
      if (!c.niftiFileUrl || !c.labelFileUrl) {
        return res.status(400).json({
          success: false,
          message: `Case ${i + 1}: both niftiFileUrl and labelFileUrl are required`
        });
      }
    }

    const test = await SegmentationTest.create({
      title,
      instructions,
      class: classId,
      teacher: req.user.id,
      duration,
      dueDate,
      segmentationCases,
      status: 'draft'
    });

    await test.populate('class', 'name code');
    await test.populate('teacher', 'name email');

    res.status(201).json({
      success: true,
      message: 'Segmentation test created successfully',
      data: test
    });
  } catch (error) {
    console.error('Create segmentation test error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create segmentation test',
      error: error.message
    });
  }
};

/**
 * @desc    Update a segmentation test (title, status, cases, etc.)
 * @route   PUT /api/segmentation-tests/:id
 * @access  Teacher
 */
exports.updateSegmentationTest = async (req, res) => {
  try {
    const test = await SegmentationTest.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can update it'
      });
    }

    const allowedUpdates = [
      'title', 'instructions', 'duration', 'dueDate',
      'status', 'segmentationCases'
    ];

    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        test[field] = req.body[field];
      }
    });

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

/**
 * @desc    Delete a segmentation test
 * @route   DELETE /api/segmentation-tests/:id
 * @access  Teacher
 */
exports.deleteSegmentationTest = async (req, res) => {
  try {
    const test = await SegmentationTest.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can delete it'
      });
    }
    await test.deleteOne();
    res.status(200).json({ success: true, message: 'Test deleted successfully' });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete test',
      error: error.message
    });
  }
};

/**
 * @desc    Get all submissions for a test (teacher analytics)
 * @route   GET /api/segmentation-tests/:id/submissions
 * @access  Teacher
 */
exports.getSubmissions = async (req, res) => {
  try {
    const test = await SegmentationTest.findById(req.params.id)
      .populate('submissions.student', 'name email profileImage');

    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }
    if (test.teacher.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Only the test creator can view submissions'
      });
    }

    const formatted = test.submissions.map((sub) => ({
      student:        sub.student,
      overallScore:   sub.overallScore,
      overallGrade:   sub.overallGrade,
      casesAttempted: sub.casesAttempted,
      casesTotal:     sub.casesTotal,
      submittedAt:    sub.submittedAt,
      caseResults:    sub.caseResults
    }));

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch submissions',
      error: error.message
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// SHARED ROUTES (teacher + student)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @desc    Get all segmentation tests for a class
 * @route   GET /api/segmentation-tests/class/:classId
 * @access  Teacher + Student
 */
exports.getTestsByClass = async (req, res) => {
  try {
    console.log('getTestsByClass called with classId:', req.params.classId);    const tests = await SegmentationTest.find({ class: req.params.classId })
      .populate('teacher', 'name email')
      .sort({ createdAt: -1 });

    console.log('Found tests count:', Array.isArray(tests) ? tests.length : 0);

    const testsWithMeta = tests.map((test) => {
      try {
        test.updateStatusBasedOnDueDate();
      } catch (e) {
        console.error('Error updating status for test', test && test._id, e);
      }

      const obj = test.toObject ? test.toObject() : Object.assign({}, test);
      obj.submissionCount = test.submissions ? test.submissions.length : 0;
      obj.isExpired = new Date() > new Date(test.dueDate);
      return obj;
    });

    // Persist any auto-close status changes (defensive)
    try {
      const toSave = tests.filter(t => typeof t.isModified === 'function' && t.isModified('status'));
      console.log('Tests to persist (status changed):', toSave.map(t => t._id));
      await Promise.all(toSave.map(t => t.save()));
    } catch (saveErr) {
      console.error('Error persisting status changes for tests:', saveErr);
      // don't fail the whole request for a save error; continue to return data
    }

    res.status(200).json({
      success: true,
      count: tests.length,
      data: testsWithMeta
    });
  } catch (error) {
    console.error('Error in getTestsByClass:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tests',
      error: error.message
    });
  }
};

/**
 * @desc    Get a single segmentation test by ID
 * @route   GET /api/segmentation-tests/:id
 * @access  Teacher + Student (student sees own submission only)
 */
exports.getTestById = async (req, res) => {
  try {
    const test = await SegmentationTest.findById(req.params.id)
      .populate('class', 'name code teacher students')
      .populate('teacher', 'name email');

    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }

    const statusChanged = test.updateStatusBasedOnDueDate();
    if (statusChanged) await test.save();

    const isTeacher = test.teacher._id.toString() === req.user.id;
    const isStudent = test.class.students.some(
      (s) => s.toString() === req.user.id
    );

    if (!isTeacher && !isStudent) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    // For students: only return their own submission, not everyone else's
    const testObj = test.toObject();
    if (isStudent && !isTeacher) {
      const mySubmission = test.submissions.find(
        (sub) => sub.student.toString() === req.user.id
      );
      testObj.mySubmission = mySubmission || null;
      delete testObj.submissions; // don't expose others
    }

    res.status(200).json({ success: true, data: testObj });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch test',
      error: error.message
    });
  }
};

// New helper: Get NIfTI volume info (axis size etc.)
exports.getNiftiInfo = async (req, res) => {
  try {
    const { nifti_url, axis = '2' } = req.query;

    if (!nifti_url) {
      return res.status(400).json({ success: false, message: 'nifti_url is required' });
    }

    const fastapiRes = await fetch(
      `${FASTAPI_URL}/nifti-info?nifti_url=${encodeURIComponent(nifti_url)}&axis=${encodeURIComponent(axis)}`
    );

    if (!fastapiRes.ok) {
      const errText = await fastapiRes.text();
      return res.status(502).json({ success: false, message: 'Failed to read NIfTI info', detail: errText });
    }

    const info = await fastapiRes.json();
    res.status(200).json({ success: true, shape: info.shape, axisSize: info.axisSize });
  } catch (error) {
    console.error('getNiftiInfo error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch NIfTI info', error: error.message });
  }
};

// New helper: Preview a CT slice PNG for a given NIfTI URL (teacher setup)
exports.previewSlice = async (req, res) => {
  try {
    const { nifti_url, slice_num, axis = '2' } = req.query;

    if (!nifti_url || slice_num === undefined) {
      return res.status(400).json({ success: false, message: 'nifti_url and slice_num are required' });
    }

    const fastapiRes = await fetch(
      `${FASTAPI_URL}/slice-from-url?nifti_url=${encodeURIComponent(nifti_url)}&slice_num=${encodeURIComponent(slice_num)}&axis=${encodeURIComponent(axis)}`
    );

    if (!fastapiRes.ok) {
      const errText = await fastapiRes.text();
      return res.status(502).json({ success: false, message: 'Failed to load preview slice', detail: errText });
    }

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    fastapiRes.body.pipe(res);
  } catch (error) {
    console.error('previewSlice error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch preview slice', error: error.message });
  }
};

/**
 * @desc    Validate a slice exists in label file
 * @route   GET /api/segmentation-tests/validate-slice
 * @access  Teacher
 *
 * Query params:
 *   - label_url: URL to label NIfTI file
 *   - slice_num: slice index to validate
 *   - axis: axis (0, 1, 2; default 2)
 *
 * Returns validation result from FastAPI
 */
exports.validateSlice = async (req, res) => {
  try {
    const { label_url, slice_num, axis = '2' } = req.query;

    if (!label_url || slice_num === undefined) {
      return res.status(400).json({ success: false, message: 'label_url and slice_num are required' });
    }

    const fastapiRes = await fetch(
      `${FASTAPI_URL}/validate-slice?label_url=${encodeURIComponent(label_url)}&slice_num=${encodeURIComponent(slice_num)}&axis=${encodeURIComponent(axis)}`
    );

    if (!fastapiRes.ok) {
      const errText = await fastapiRes.text();
      return res.status(502).json({ success: false, message: 'Validation failed', detail: errText });
    }

    const data = await fastapiRes.json();
    res.status(200).json({ success: true, ...data });
  } catch (error) {
    console.error('validateSlice error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Submit a mask for one case inside a segmentation test.
 *          Node.js proxies the mask PNG to FastAPI for scoring,
 *          then stores the result in MongoDB.
 *
 * @route   POST /api/segmentation-tests/:id/submit-case/:caseIndex
 * @access  Student
 *
 * Body: multipart/form-data
 *   - mask: PNG file (student's annotation)
 */
exports.submitCase = async (req, res) => {
  try {
    const { id, caseIndex } = req.params;
    const caseIdx = parseInt(caseIndex, 10);

    const test = await SegmentationTest.findById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }

    // Deadline check
    if (new Date() > new Date(test.dueDate)) {
      return res.status(400).json({
        success: false,
        message: 'Test deadline has passed'
      });
    }

    const segCase = test.segmentationCases[caseIdx];
    if (!segCase) {
      return res.status(404).json({ success: false, message: 'Case not found' });
    }

    // Validate sliceNum
    if (segCase.sliceNum == null || !Number.isInteger(segCase.sliceNum) || segCase.sliceNum < 0) {
      return res.status(400).json({ success: false, message: 'Invalid slice number in case config' });
    }

    // Mask file must be attached via multer (configure in route)
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Mask file is required' });
    }    // Build form-data for FastAPI
    const form = new FormData();
    form.append('student_mask', req.file.buffer, {
      filename: 'mask.png',
      contentType: 'image/png'
    });
    form.append('nifti_url', segCase.niftiFileUrl);
    form.append('label_url', segCase.labelFileUrl);
    form.append('slice_num', segCase.sliceNum.toString());
    form.append('axis', (segCase.axis ?? 2).toString());

    const fastapiRes = await fetch(`${FASTAPI_URL}/score-from-urls`, {
      method: 'POST',
      body: form,
      headers: form.getHeaders()
    });

    if (!fastapiRes.ok) {
      const errText = await fastapiRes.text();
      console.error('FastAPI error:', errText);
      return res.status(502).json({ success: false, message: 'Scoring service error', detail: errText });
    }

    const scoring = await fastapiRes.json();    // Build the caseResult object to store
    const caseResult = {
      caseId:            segCase._id,
      diceScore:         scoring.scores?.dice ?? null,
      iouScore:          scoring.scores?.iou ?? null,
      precision:         scoring.scores?.precision ?? null,
      recall:            scoring.scores?.recall ?? null,
      truePositives:     scoring.statistics?.true_positives ?? null,
      falsePositives:    scoring.statistics?.false_positives ?? null,
      falseNegatives:    scoring.statistics?.false_negatives ?? null,
      groundTruthPixels: scoring.statistics?.ground_truth_pixels ?? null,
      annotatedPixels:   scoring.statistics?.annotated_pixels ?? null,
      grade:             scoring.grade ?? null,
      feedback:          scoring.feedback ?? [],
      organBreakdown:    scoring.organBreakdown ?? [],
      attempted:         true,
      submittedMaskUrl:  null
    };

    res.status(200).json({ success: true, message: 'Case scored successfully', data: { caseIndex: caseIdx, caseResult } });
  } catch (error) {
    console.error('Submit case error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit case', error: error.message });
  }
};

/**
 * @desc    Finalise the full test – save all case results to MongoDB at once.
 *          Called by Flutter after all cases are scored locally.
 *
 * @route   POST /api/segmentation-tests/:id/finalise
 * @access  Student
 */
exports.finaliseTest = async (req, res) => {
  try {
    const test = await SegmentationTest.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }

    const { caseResults } = req.body;
    if (!caseResults || !Array.isArray(caseResults)) {
      return res.status(400).json({ success: false, message: 'caseResults array is required' });
    }

    try {
      const result = await test.saveSubmission(req.user.id, caseResults);
      res.status(200).json({ success: true, message: 'Test submitted successfully', data: result });
    } catch (err) {
      const clientErrors = ['Test already submitted', 'Test deadline has passed'];
      if (clientErrors.includes(err.message)) {
        return res.status(400).json({ success: false, message: err.message });
      }
      throw err;
    }
  } catch (error) {
    console.error('Finalise test error:', error);
    res.status(500).json({ success: false, message: 'Failed to finalise test', error: error.message });
  }
};

/**
 * @desc    Get the CT slice image for a specific case.
 *          Node.js proxies the request to FastAPI which streams the PNG.
 *
 * @route   GET /api/segmentation-tests/:id/slice/:caseIndex
 * @access  Student + Teacher
 */
exports.getCTSlice = async (req, res) => {
  try {
    const { id, caseIndex } = req.params;
    const test = await SegmentationTest.findById(id).select('segmentationCases teacher class');

    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }

    const segCase = test.segmentationCases[parseInt(caseIndex, 10)];
    if (!segCase) {
      return res.status(404).json({ success: false, message: 'Case not found' });
    }

    // Stream from FastAPI
    const fastapiRes = await fetch(
      `${FASTAPI_URL}/slice-from-url?nifti_url=${encodeURIComponent(segCase.niftiFileUrl)}&slice_num=${segCase.sliceNum}&axis=${segCase.axis ?? 2}`
    );

    if (!fastapiRes.ok) {
      return res.status(502).json({ success: false, message: 'Failed to load CT slice' });
    }

    res.setHeader('Content-Type', 'image/png');
    fastapiRes.body.pipe(res);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch CT slice',
      error: error.message
    });
  }
};

/**
 * @desc    Get ground truth mask for a case (shown after submission)
 * @route   GET /api/segmentation-tests/:id/ground-truth/:caseIndex
 * @access  Student (only if already submitted) + Teacher
 */
exports.getGroundTruth = async (req, res) => {
  try {
    const { id, caseIndex } = req.params;
    const test = await SegmentationTest.findById(id).select('segmentationCases submissions teacher');

    if (!test) {
      return res.status(404).json({ success: false, message: 'Test not found' });
    }

    const isTeacher = test.teacher.toString() === req.user.id;
    const hasSubmitted = test.submissions.some(
      (s) => s.student.toString() === req.user.id
    );

    if (!isTeacher && !hasSubmitted) {
      return res.status(403).json({
        success: false,
        message: 'Ground truth is only available after submitting the test'
      });
    }

    const segCase = test.segmentationCases[parseInt(caseIndex, 10)];
    if (!segCase) {
      return res.status(404).json({ success: false, message: 'Case not found' });
    }

    const fastapiRes = await fetch(
      `${FASTAPI_URL}/ground-truth-from-url?label_url=${encodeURIComponent(segCase.labelFileUrl)}&slice_num=${segCase.sliceNum}&axis=${segCase.axis ?? 2}`
    );

    if (!fastapiRes.ok) {
      return res.status(502).json({ success: false, message: 'Failed to load ground truth' });
    }

    res.setHeader('Content-Type', 'image/png');
    fastapiRes.body.pipe(res);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ground truth',
      error: error.message
    });
  }
};