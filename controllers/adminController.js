// controllers/adminController.js
const User = require('../models/User');
const Class = require('../models/Class');
const Test = require('../models/Test');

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


// Get overall class performance statistics
exports.getClassPerformance = async (req, res) => {
  try {
    const { classId } = req.params;

    // Get class with populated students
    const classData = await Class.findById(classId)
      .populate('students', 'name email')
      .populate('teacher', 'name');

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Get all tests for this class
    const tests = await Test.find({ class: classId });

    // Calculate student performance
    const studentPerformance = await Promise.all(
      classData.students.map(async (student) => {
        const submissions = [];
        
        // Get all submissions for this student across all tests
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

        // Calculate metrics
        const totalTests = submissions.length;
        const avgScore = totalTests > 0 
          ? submissions.reduce((sum, s) => sum + s.score, 0) / totalTests 
          : 0;

        // Calculate trend (compare last 3 vs previous 3 submissions)
        let trend = 'stable';
        let improvement = 0;
        
        if (submissions.length >= 6) {
          const sorted = submissions.sort((a, b) => 
            new Date(b.submittedAt) - new Date(a.submittedAt)
          );
          const recent = sorted.slice(0, 3).reduce((sum, s) => sum + s.score, 0) / 3;
          const previous = sorted.slice(3, 6).reduce((sum, s) => sum + s.score, 0) / 3;
          improvement = Math.round(recent - previous);
          trend = improvement > 0 ? 'up' : improvement < 0 ? 'down' : 'stable';
        }

        return {
          id: student._id,
          name: student.name,
          email: student.email,
          avatar: student.name.split(' ').map(n => n[0]).join('').toUpperCase(),
          avgScore: Math.round(avgScore),
          totalTests,
          trend,
          improvement,
          recentSubmissions: submissions.slice(-5)
        };
      })
    );

    // Sort by average score
    studentPerformance.sort((a, b) => b.avgScore - a.avgScore);

    res.json({
      class: {
        id: classData._id,
        name: classData.name,
        teacher: classData.teacher.name,
        totalStudents: classData.students.length
      },
      students: studentPerformance,
      topPerformers: studentPerformance.slice(0, 10)
    });

  } catch (error) {
    console.error('Error fetching class performance:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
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
    const classData = await Class.findById(classId).populate('students', 'name');
    console.log('Class data:', classData);
    if (!classData) {
      console.log('Class not found for id:', classId);
      return res.status(404).json({ success: false, message: 'Class not found' });
    }
    console.log('Students in class:', classData.students);
    const leaderboard = await Promise.all(
      classData.students.map(async (student) => {
        let totalScore = 0;
        let testsCompleted = 0;

        tests.forEach(test => {
          const submission = test.submissions.find(
            sub => sub.student.toString() === student._id.toString()
          );
          if (submission) {
            totalScore += submission.score;
            testsCompleted++;
          }
        });

        console.log('Student:', student.name, 'Total Score:', totalScore, 'Tests Completed:', testsCompleted);
        return {
          userId: student._id,
          name: student.name,
          avatar: student.name.charAt(0).toUpperCase(),
          score: totalScore,
          testsCompleted,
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

// Track learning progress per topic
exports.getTopicProgress = async (req, res) => {
  try {
    const { classId } = req.params;

    const tests = await Test.find({ class: classId });
    
    // Group tests by topic (assuming test.title contains topic info)
    // You might want to add a 'topic' field to your Test schema
    const topicMap = new Map();

    tests.forEach(test => {
      // Extract topic from title or use a dedicated field
      const topic = test.title.split(' ')[0]; // Simple extraction
      
      if (!topicMap.has(topic)) {
        topicMap.set(topic, {
          topic,
          totalTests: 0,
          totalSubmissions: 0,
          totalScore: 0,
          avgScore: 0
        });
      }

      const topicData = topicMap.get(topic);
      topicData.totalTests++;
      
      test.submissions.forEach(sub => {
        topicData.totalSubmissions++;
        topicData.totalScore += sub.score;
      });
    });

    // Calculate averages
    const topicProgress = Array.from(topicMap.values()).map(topic => ({
      ...topic,
      avgScore: topic.totalSubmissions > 0 
        ? Math.round(topic.totalScore / topic.totalSubmissions) 
        : 0,
      completionRate: Math.round((topic.totalSubmissions / (topic.totalTests * tests.length)) * 100)
    }));

    res.json({ topics: topicProgress });

  } catch (error) {
    console.error('Error fetching topic progress:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// View performance trend over time
exports.getPerformanceTrend = async (req, res) => {
  try {
    const { classId } = req.params;
    const { period = '6months' } = req.query; // 6months, 1year, etc.

    const tests = await Test.find({ class: classId })
      .sort({ createdAt: 1 });

    const classData = await Class.findById(classId);

    // Group submissions by month
    const monthlyData = new Map();

    tests.forEach(test => {
      test.submissions.forEach(sub => {
        const month = new Date(sub.submittedAt).toLocaleString('default', { 
          month: 'short',
          year: 'numeric'
        });

        if (!monthlyData.has(month)) {
          monthlyData.set(month, {
            month,
            totalScore: 0,
            totalSubmissions: 0,
            avgScore: 0,
            studentCount: classData.students.length
          });
        }

        const data = monthlyData.get(month);
        data.totalScore += sub.score;
        data.totalSubmissions++;
      });
    });

    // Calculate averages
    const trend = Array.from(monthlyData.values()).map(data => ({
      ...data,
      performance: data.totalSubmissions > 0 
        ? Math.round(data.totalScore / data.totalSubmissions) 
        : 0
    }));

    res.json({ 
      trend,
      summary: {
        totalTests: tests.length,
        avgClassPerformance: trend.length > 0 
          ? Math.round(trend.reduce((sum, t) => sum + t.performance, 0) / trend.length)
          : 0
      }
    });

  } catch (error) {
    console.error('Error fetching performance trend:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Delete student from class
exports.removeStudentFromClass = async (req, res) => {
  try {
    const { classId, studentId } = req.params;

    // Remove student from class
    const classData = await Class.findByIdAndUpdate(
      classId,
      { $pull: { students: studentId } },
      { new: true }
    );

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Remove student submissions from all tests in this class
    await Test.updateMany(
      { class: classId },
      { $pull: { submissions: { student: studentId } } }
    );

    res.json({ 
      message: 'Student removed successfully',
      class: classData 
    });

  } catch (error) {
    console.error('Error removing student:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};