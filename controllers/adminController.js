// controllers/adminController.js
const User = require('../models/User');
const Class = require('../models/Class');
const Test = require('../models/Test');
const SegmentationTest = require('../models/SegmentationTest');

// @desc    Get all pending teacher approvals
// @route   GET /api/admin/pending-teachers
// @access  Private/Admin
exports.getPendingTeachers = async (req, res) => {
  try {
    const pendingTeachers = await User.find({
      role: 'teacher',
      isApproved: false
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: pendingTeachers.length,
      data: pendingTeachers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching pending teachers',
      error: error.message
    });
  }
};

// @desc    Approve teacher account
// @route   PUT /api/admin/approve-teacher/:id
// @access  Private/Admin
exports.approveTeacher = async (req, res) => {
  try {
    const teacher = await User.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    if (teacher.role !== 'teacher') {
      return res.status(400).json({
        success: false,
        message: 'User is not a teacher'
      });
    }

    teacher.isApproved = true;
    await teacher.save();

    res.status(200).json({
      success: true,
      message: 'Teacher approved successfully',
      data: teacher
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error approving teacher',
      error: error.message
    });
  }
};

// @desc    Reject/Delete teacher account
// @route   DELETE /api/admin/reject-teacher/:id
// @access  Private/Admin
exports.rejectTeacher = async (req, res) => {
  try {
    const teacher = await User.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: 'Teacher not found'
      });
    }

    if (teacher.role !== 'teacher') {
      return res.status(400).json({
        success: false,
        message: 'User is not a teacher'
      });
    }

    await teacher.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Teacher registration rejected and deleted'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error rejecting teacher',
      error: error.message
    });
  }
};

// @desc    Get all users with filters
// @route   GET /api/admin/users
// @access  Private/Admin
exports.getAllUsers = async (req, res) => {
  try {
    const { role, isApproved, isActive, search } = req.query;
    
    const query = {};
    
    if (role) query.role = role;
    if (isApproved !== undefined) query.isApproved = isApproved === 'true';
    if (isActive !== undefined) query.isActive = isActive === 'true';
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .select('-password');

    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching users',
      error: error.message
    });
  }
};

// @desc    Deactivate user account
// @route   PUT /api/admin/deactivate-user/:id
// @access  Private/Admin
exports.deactivateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deactivating themselves
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot deactivate your own account'
      });
    }

    user.isActive = false;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'User deactivated successfully',
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deactivating user',
      error: error.message
    });
  }
};

// @desc    Activate user account
// @route   PUT /api/admin/activate-user/:id
// @access  Private/Admin
exports.activateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isActive = true;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'User activated successfully',
      data: user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error activating user',
      error: error.message
    });
  }
};

// @desc    Delete user
// @route   DELETE /api/admin/delete-user/:id
// @access  Private/Admin
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Prevent admin from deleting themselves
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete your own account'
      });
    }

    await user.deleteOne();

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting user',
      error: error.message
    });
  }
};




// Get leaderboard for students
exports.getLeaderboard = async (req, res) => {
  try {
    const { id } = req.params;
    const classId = id;
    const userId = req.user.id; // From auth middleware

    console.log('getLeaderboard called for classId:', classId);
    const tests = await Test.find({ class: classId });
    console.log('Tests found:', tests.length);
    
    const segmentationTests = await SegmentationTest.find({ class: classId });
    console.log('Segmentation tests found:', segmentationTests.length);
    
    const classData = await Class.findById(classId).populate('students', 'name');
    console.log('Class data:', classData);
    if (!classData) {
      console.log('Class not found for id:', classId);
      return res.status(404).json({ success: false, message: 'Class not found' });
    }
    console.log('Students in class:', classData.students);
    
    const leaderboard = await Promise.all(
      classData.students.map(async (student) => {
        // Calculate test scores
        let testTotalScore = 0;
        let testCount = 0;

        tests.forEach(test => {
          const submission = test.submissions.find(
            sub => sub.student.toString() === student._id.toString()
          );
          if (submission) {
            testTotalScore += submission.score;
            testCount++;
          }
        });        // Calculate segmentation test accuracy
        let segmentationTotalAccuracy = 0;
        let segmentationCount = 0;

        segmentationTests.forEach(segTest => {
          const submission = segTest.submissions.find(
            sub => sub.student.toString() === student._id.toString()
          );
          if (submission) {
            let accuracy = 0;
            if (submission.caseResults && submission.caseResults.length > 0) {
              const attemptedCases = submission.caseResults.filter(cr => cr.attempted);
              if (attemptedCases.length > 0) {
                const avgDice = attemptedCases.reduce((sum, result) => sum + (result.diceScore || 0), 0) / attemptedCases.length;
                accuracy = Math.round(avgDice);
              }
            }
            segmentationTotalAccuracy += accuracy;
            segmentationCount++;
          }
        });

        // Combined score
        const totalScore = testTotalScore + segmentationTotalAccuracy;
        const totalCompleted = testCount + segmentationCount;

        console.log('Student:', student.name, 'Test Score:', testTotalScore, 'Segmentation Accuracy:', segmentationTotalAccuracy, 'Total Score:', totalScore);
        return {
          userId: student._id,
          name: student.name,
          avatar: student.name.charAt(0).toUpperCase(),
          score: totalScore,
          testsCompleted: totalCompleted,
          tests: {
            score: testTotalScore,
            completed: testCount,
          },
          segmentationTests: {
            accuracy: segmentationTotalAccuracy,
            completed: segmentationCount,
          },
          isCurrentUser: student._id.toString() === userId
        };
      })
    );

    // Sort by total score
    leaderboard.sort((a, b) => b.score - a.score);

    // Add ranks
    leaderboard.forEach((user, index) => {
      user.rank = index + 1;
    });

    res.json({
      leaderboard,
      currentUser: leaderboard.find(u => u.isCurrentUser),
      totalParticipants: leaderboard.length
    });

  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
// controllers/adminController.js

// Get dashboard overview statistics
exports.getDashboardStats = async (req, res) => {
  try {
    // Total Students
    const totalStudents = await User.countDocuments({ role: 'student' });
    
    // Active Teachers
    const activeTeachers = await User.countDocuments({ 
      role: 'teacher', 
      isActive: true 
    });
    
    // Total Assessments (Tests)
    const totalAssessments = await Test.countDocuments();
    
    // Calculate Average Performance
    const allTests = await Test.find();
    let totalScores = 0;
    let totalSubmissions = 0;
    
    allTests.forEach(test => {
      test.submissions.forEach(sub => {
        totalScores += sub.score;
        totalSubmissions++;
      });
    });
    
    const avgPerformance = totalSubmissions > 0 
      ? (totalScores / totalSubmissions).toFixed(1) 
      : 0;
    
    // Calculate trends (compare with last month)
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    
    const studentsLastMonth = await User.countDocuments({ 
      role: 'student',
      createdAt: { $lte: oneMonthAgo }
    });
    
    const teachersLastMonth = await User.countDocuments({ 
      role: 'teacher', 
      isActive: true,
      createdAt: { $lte: oneMonthAgo }
    });
    
    const assessmentsLastMonth = await Test.countDocuments({
      createdAt: { $lte: oneMonthAgo }
    });
    
    // Calculate percentage changes
    const studentChange = studentsLastMonth > 0 
      ? (((totalStudents - studentsLastMonth) / studentsLastMonth) * 100).toFixed(0)
      : 0;
      
    const teacherChange = teachersLastMonth > 0 
      ? (((activeTeachers - teachersLastMonth) / teachersLastMonth) * 100).toFixed(0)
      : 0;
      
    const assessmentChange = assessmentsLastMonth > 0 
      ? (((totalAssessments - assessmentsLastMonth) / assessmentsLastMonth) * 100).toFixed(0)
      : 0;
    
    // Calculate performance trend
    const testsLastMonth = await Test.find({
      createdAt: { $lte: oneMonthAgo }
    });
    
    let lastMonthScores = 0;
    let lastMonthSubmissions = 0;
    
    testsLastMonth.forEach(test => {
      test.submissions.forEach(sub => {
        lastMonthScores += sub.score;
        lastMonthSubmissions++;
      });
    });
    
    const lastMonthAvg = lastMonthSubmissions > 0 
      ? lastMonthScores / lastMonthSubmissions 
      : avgPerformance;
    
    const performanceChange = lastMonthAvg > 0
      ? (((avgPerformance - lastMonthAvg) / lastMonthAvg) * 100).toFixed(0)
      : 0;

    res.json({
      success: true,
      stats: {
        totalStudents: {
          value: totalStudents,
          change: `${studentChange >= 0 ? '+' : ''}${studentChange}%`,
          trend: studentChange >= 0 ? 'up' : 'down'
        },
        activeTeachers: {
          value: activeTeachers,
          change: `${teacherChange >= 0 ? '+' : ''}${teacherChange}%`,
          trend: teacherChange >= 0 ? 'up' : 'down'
        },
        totalAssessments: {
          value: totalAssessments,
          change: `${assessmentChange >= 0 ? '+' : ''}${assessmentChange}%`,
          trend: assessmentChange >= 0 ? 'up' : 'down'
        },
        avgPerformance: {
          value: `${avgPerformance}%`,
          change: `${performanceChange >= 0 ? '+' : ''}${performanceChange}%`,
          trend: performanceChange >= 0 ? 'up' : 'down'
        }
      }
    });
    
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Get performance trend data (last 6 months)
exports.getPerformanceTrendData = async (req, res) => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const tests = await Test.find({
      createdAt: { $gte: sixMonthsAgo }
    }).sort({ createdAt: 1 });
    
    // Group by month
    const monthlyData = {};
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // Initialize last 6 months
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthKey = `${monthNames[date.getMonth()]}`;
      monthlyData[monthKey] = {
        month: monthKey,
        performance: 0,
        students: 0,
        totalScore: 0,
        totalSubmissions: 0
      };
    }
    
    // Process test data
    tests.forEach(test => {
      const monthKey = monthNames[new Date(test.createdAt).getMonth()];
      
      if (monthlyData[monthKey]) {
        test.submissions.forEach(sub => {
          monthlyData[monthKey].totalScore += sub.score;
          monthlyData[monthKey].totalSubmissions++;
        });
      }
    });
    
    // Calculate averages and get student counts
    const performanceData = await Promise.all(
      Object.values(monthlyData).map(async (data) => {
        const monthDate = new Date();
        const monthIndex = monthNames.indexOf(data.month);
        monthDate.setMonth(monthIndex);
        monthDate.setDate(1);
        
        const studentsCount = await User.countDocuments({
          role: 'student',
          createdAt: { $lte: monthDate }
        });
        
        return {
          month: data.month,
          performance: data.totalSubmissions > 0 
            ? Math.round(data.totalScore / data.totalSubmissions) 
            : 0,
          students: studentsCount
        };
      })
    );
    
    res.json({
      success: true,
      data: performanceData
    });
    
  } catch (error) {
    console.error('Error fetching performance trend:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Get topic progress across all classes
exports.getAllTopicsProgress = async (req, res) => {
  try {
    const tests = await Test.find();
    
    // Extract topics from test titles
    // Assuming format like "CT Basics - Assessment 1" or "Liver Segmentation Test"
    const topicMap = new Map();
    
    tests.forEach(test => {
      // Extract topic (everything before '-' or first word)
      let topic = test.title.split('-')[0].trim();
      if (!topic) topic = test.title.split(' ').slice(0, 2).join(' ');
      
      if (!topicMap.has(topic)) {
        topicMap.set(topic, {
          topic,
          totalScore: 0,
          totalSubmissions: 0,
          totalTests: 0
        });
      }
      
      const topicData = topicMap.get(topic);
      topicData.totalTests++;
      
      test.submissions.forEach(sub => {
        topicData.totalScore += sub.score;
        topicData.totalSubmissions++;
      });
    });
    
    // Calculate progress percentages
    const topicProgress = Array.from(topicMap.values())
      .map(topic => ({
        topic: topic.topic,
        progress: topic.totalSubmissions > 0 
          ? Math.round(topic.totalScore / topic.totalSubmissions) 
          : 0
      }))
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 5); // Top 5 topics
    
    res.json({
      success: true,
      data: topicProgress
    });
    
  } catch (error) {
    console.error('Error fetching topic progress:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Improved getClassPerformance
exports.getClassPerformance = async (req, res) => {
  try {
    const { classId } = req.params;

    const classData = await Class.findById(classId)
      .populate('students', 'name email')
      .populate('teacher', 'name');

    if (!classData) {
      return res.status(404).json({ 
        success: false, 
        message: 'Class not found' 
      });
    }

    const tests = await Test.find({ class: classId });

    const studentPerformance = await Promise.all(
      classData.students.map(async (student) => {
        const submissions = [];
        
        tests.forEach(test => {
          const submission = test.submissions.find(
            sub => sub.student.toString() === student._id.toString()
          );
          if (submission) {
            submissions.push({
              testId: test._id,
              testTitle: test.title,
              score: submission.score,
              submittedAt: submission.submittedAt
            });
          }
        });

        const totalTests = submissions.length;
        const avgScore = totalTests > 0 
          ? Math.round(submissions.reduce((sum, s) => sum + s.score, 0) / totalTests)
          : 0;

        // Calculate trend
        let trend = 'stable';
        let improvement = 0;
        
        if (submissions.length >= 6) {
          const sorted = [...submissions].sort((a, b) => 
            new Date(b.submittedAt) - new Date(a.submittedAt)
          );
          const recent = sorted.slice(0, 3).reduce((sum, s) => sum + s.score, 0) / 3;
          const previous = sorted.slice(3, 6).reduce((sum, s) => sum + s.score, 0) / 3;
          improvement = Math.round(recent - previous);
          trend = improvement > 0 ? 'up' : improvement < 0 ? 'down' : 'stable';
        } else if (submissions.length >= 2) {
          const sorted = [...submissions].sort((a, b) => 
            new Date(b.submittedAt) - new Date(a.submittedAt)
          );
          improvement = Math.round(sorted[0].score - sorted[1].score);
          trend = improvement > 0 ? 'up' : improvement < 0 ? 'down' : 'stable';
        }

        // Generate avatar
        const nameParts = student.name.split(' ');
        const avatar = nameParts.length > 1 
          ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
          : student.name.substring(0, 2).toUpperCase();

        return {
          id: student._id,
          name: student.name,
          email: student.email,
          avatar,
          avgScore,
          totalTests,
          trend,
          improvement,
          recentSubmissions: submissions.slice(-5)
        };
      })
    );

    studentPerformance.sort((a, b) => b.avgScore - a.avgScore);

    res.json({
      success: true,
      class: {
        id: classData._id,
        name: classData.name,
        teacher: classData.teacher?.name || 'Unassigned',
        totalStudents: classData.students.length
      },
      students: studentPerformance,
      topPerformers: studentPerformance.slice(0, 10)
    });

  } catch (error) {
    console.error('Error fetching class performance:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Improved getTopicProgress for specific class
exports.getTopicProgress = async (req, res) => {
  try {
    const { classId } = req.params;

    const tests = await Test.find({ class: classId });
    
    const topicMap = new Map();

    tests.forEach(test => {
      let topic = test.title.split('-')[0].trim();
      if (!topic) topic = test.title.split(' ').slice(0, 2).join(' ');
      
      if (!topicMap.has(topic)) {
        topicMap.set(topic, {
          topic,
          totalTests: 0,
          totalSubmissions: 0,
          totalScore: 0
        });
      }

      const topicData = topicMap.get(topic);
      topicData.totalTests++;
      
      test.submissions.forEach(sub => {
        topicData.totalSubmissions++;
        topicData.totalScore += sub.score;
      });
    });

    const topicProgress = Array.from(topicMap.values()).map(topic => ({
      topic: topic.topic,
      avgScore: topic.totalSubmissions > 0 
        ? Math.round(topic.totalScore / topic.totalSubmissions) 
        : 0,
      totalTests: topic.totalTests,
      completionRate: topic.totalSubmissions > 0
        ? Math.round((topic.totalSubmissions / (topic.totalTests * 100)) * 100)
        : 0
    }));

    res.json({ 
      success: true, 
      topics: topicProgress 
    });

  } catch (error) {
    console.error('Error fetching topic progress:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};

// Improved getPerformanceTrend for specific class
exports.getPerformanceTrend = async (req, res) => {
  try {
    const { classId } = req.params;

    const tests = await Test.find({ class: classId })
      .sort({ createdAt: 1 });

    const classData = await Class.findById(classId);

    if (!classData) {
      return res.status(404).json({ 
        success: false, 
        message: 'Class not found' 
      });
    }

    const monthlyData = new Map();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    tests.forEach(test => {
      test.submissions.forEach(sub => {
        const date = new Date(sub.submittedAt);
        const monthKey = monthNames[date.getMonth()];

        if (!monthlyData.has(monthKey)) {
          monthlyData.set(monthKey, {
            month: monthKey,
            totalScore: 0,
            totalSubmissions: 0,
            studentCount: classData.students.length
          });
        }

        const data = monthlyData.get(monthKey);
        data.totalScore += sub.score;
        data.totalSubmissions++;
      });
    });

    const trend = Array.from(monthlyData.values()).map(data => ({
      month: data.month,
      performance: data.totalSubmissions > 0 
        ? Math.round(data.totalScore / data.totalSubmissions) 
        : 0,
      students: data.studentCount
    }));

    const avgClassPerformance = trend.length > 0 
      ? Math.round(trend.reduce((sum, t) => sum + t.performance, 0) / trend.length)
      : 0;

    res.json({ 
      success: true,
      trend,
      summary: {
        totalTests: tests.length,
        avgClassPerformance
      }
    });

  } catch (error) {
    console.error('Error fetching performance trend:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error', 
      error: error.message 
    });
  }
};
// get all students with their classes and average scores
exports.getAllStudents = async (req, res) => {
  try {
    // Get all students with their enrolled classes
    const students = await User.find({ role: 'student' })
      .select('name email')
      .lean();

    // For each student, find their classes
    const studentsWithClasses = await Promise.all(
      students.map(async (student) => {
        const classes = await Class.find({ students: student._id })
          .select('name')
          .lean();

        // Get average score for each class using Test model
        const classesWithScores = await Promise.all(
          classes.map(async (cls) => {
            // Find all tests for this class where this student has a submission
            const tests = await Test.find({ class: cls._id, 'submissions.student': student._id });
            let totalScore = 0;
            let submissionCount = 0;
            tests.forEach(test => {
              const submission = test.submissions.find(sub => sub.student.toString() === student._id.toString());
              if (submission) {
                totalScore += submission.score || 0;
                submissionCount++;
              }
            });
            const avgScore = submissionCount > 0 ? Math.round(totalScore / submissionCount) : 0;
            return {
              id: cls._id.toString(),
              name: cls.name,
              avgScore
            };
          })
        );

        // Generate avatar initials
        const nameParts = student.name.split(' ');
        const avatar = nameParts.length > 1 
          ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
          : student.name.substring(0, 2).toUpperCase();

        return {
          id: student._id.toString(),
          name: student.name,
          email: student.email,
          avatar,
          classes: classesWithScores
        };
      })
    );

    res.status(200).json({
      success: true,
      students: studentsWithClasses
    });
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch students',
      error: error.message
    });
  }
};

// Delete student from class
exports.removeStudentFromClass = async (req, res) => {
  try {
    const { classId, studentId } = req.params;
    
    // Find the class
    const classData = await Class.findById(classId);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    // Check if student is in the class
    const studentIndex = classData.students.findIndex(
      student => student.toString() === studentId
    );
    
    if (studentIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Student not found in this class'
      });
    }
    
    // Remove student from class
    classData.students.splice(studentIndex, 1);
    await classData.save();
    
    res.status(200).json({
      success: true,
      message: 'Student removed from class successfully',
      data: {
        classId: classData._id,
        className: classData.name,
        studentId: studentId
      }
    });
  } catch (error) {
    console.error('Error removing student from class:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove student from class',
      error: error.message
    });
  }
};