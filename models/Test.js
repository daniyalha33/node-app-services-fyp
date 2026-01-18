// models/Test.js
const mongoose = require('mongoose');

const mcqQuestionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true
  },
  options: [{
    type: String,
    required: true
  }],
  correctAnswer: {
    type: Number,
    required: true,
    min: 0,
    max: 3
  }
});

const submissionSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  answers: mongoose.Schema.Types.Mixed, // For MCQ: array of numbers, for segmentation: different structure
  score: Number, // Percentage score
  rawScore: Number, // Actual correct answers
  totalQuestions: Number, // Total questions in test
  submittedAt: {
    type: Date,
    default: Date.now
  },
  feedback: String
});

const testSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Test title is required'],
    trim: true
  },
  type: {
    type: String,
    enum: ['mcq', 'segmentation'],
    required: true
  },
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  duration: {
    type: Number, // in minutes
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  // For MCQ tests
  questions: [mcqQuestionSchema],
  
  // For segmentation tests (to be implemented later)
  segmentationCases: [{
    description: String,
    caseFileUrl: String,
    labelFileUrl: String
  }],
  
  submissions: [submissionSchema],
  
  status: {
    type: String,
    enum: ['draft', 'active', 'closed'],
    default: 'draft'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Virtual for submission count
testSchema.virtual('submissionCount').get(function() {
  return this.submissions.length;
});

// Virtual to check if test is expired
testSchema.virtual('isExpired').get(function() {
  return new Date() > new Date(this.dueDate);
});

// Method to auto-update status based on due date
testSchema.methods.updateStatusBasedOnDueDate = function() {
  const now = new Date();
  const dueDate = new Date(this.dueDate);
  
  // If current time is past due date and status is active, close it
  if (now > dueDate && this.status === 'active') {
    this.status = 'closed';
    return true; // Status was changed
  }
  return false; // No change
};

// Method to submit test with improved scoring
testSchema.methods.submitTest = function(studentId, answers) {
  // Check if student already submitted
  const existingSubmission = this.submissions.find(
    sub => sub.student.toString() === studentId.toString()
  );
  
  if (existingSubmission) {
    throw new Error('Test already submitted');
  }
  
  // Only check if past due date
  if (new Date() > new Date(this.dueDate)) {
    this.status = 'closed';
    throw new Error('Test deadline has passed');
  }
  
  // Calculate score for MCQ
  let rawScore = 0;
  let totalQuestions = 0;
  let percentageScore = 0;
  
  if (this.type === 'mcq') {
    totalQuestions = this.questions.length;
    
    answers.forEach((answer, index) => {
      if (this.questions[index] && answer === this.questions[index].correctAnswer) {
        rawScore++;
      }
    });
    
    percentageScore = totalQuestions > 0 ? (rawScore / totalQuestions) * 100 : 0;
  }
  
  this.submissions.push({
    student: studentId,
    answers,
    score: percentageScore,
    rawScore: rawScore,
    totalQuestions: totalQuestions,
    submittedAt: new Date()
  });
  
  return this.save().then(() => ({
    score: percentageScore,
    rawScore: rawScore,
    totalQuestions: totalQuestions
  }));
};

// Static method to close expired tests (can be called by cron job)
testSchema.statics.closeExpiredTests = async function() {
  const now = new Date();
  
  const result = await this.updateMany(
    {
      status: 'active',
      dueDate: { $lt: now }
    },
    {
      status: 'closed'
    }
  );
  
  return result;
};

// Pre-find middleware to auto-update status
testSchema.pre(/^find/, function(next) {
  // This will run before any find query
  // Note: This won't update the database, just the returned documents
  next();
});

module.exports = mongoose.model('Test', testSchema);