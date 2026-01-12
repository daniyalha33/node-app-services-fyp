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
  score: Number,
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

// Method to submit test
testSchema.methods.submitTest = function(studentId, answers) {
  // Check if student already submitted
  const existingSubmission = this.submissions.find(
    sub => sub.student.toString() === studentId.toString()
  );
  
  if (existingSubmission) {
    throw new Error('Test already submitted');
  }
  
  // Calculate score for MCQ
  let score = 0;
  if (this.type === 'mcq') {
    answers.forEach((answer, index) => {
      if (this.questions[index] && answer === this.questions[index].correctAnswer) {
        score++;
      }
    });
    score = (score / this.questions.length) * 100;
  }
  
  this.submissions.push({
    student: studentId,
    answers,
    score,
    submittedAt: new Date()
  });
  
  return this.save();
};

module.exports = mongoose.model('Test', testSchema);