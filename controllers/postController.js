// controllers/postController.js
const Class = require('../models/Class');

// @desc    Create a post in class
// @route   POST /api/classes/:id/posts
// @access  Private/Teacher
exports.createPost = async (req, res) => {
  try {
    const { content } = req.body;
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
        message: 'Only the class teacher can create posts'
      });
    }
    
    classData.posts.unshift({
      author: req.user.id,
      content
    });
    
    await classData.save();
    await classData.populate('posts.author', 'name email profileImage');
    
    res.status(201).json({
      success: true,
      message: 'Post created successfully',
      data: classData.posts[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create post',
      error: error.message
    });
  }
};

// @desc    Get all posts for a class
// @route   GET /api/classes/:id/posts
// @access  Private
exports.getPosts = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('posts.author', 'name email profileImage')
      .populate('posts.comments.author', 'name email profileImage')
      .populate('posts.likes', 'name email profileImage');
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    if (classData.posts.length > 0) {
      const firstPost = classData.posts[0];
      console.log('=== DEBUG getPosts ===');
      console.log('First post id:', firstPost._id);
      console.log('Comments count:', firstPost.comments.length);
      if (firstPost.comments.length > 0) {
        console.log('First comment raw:', JSON.stringify(firstPost.comments[0].toObject ? firstPost.comments[0].toObject() : firstPost.comments[0], null, 2));
      }
    }
    
    res.status(200).json({
      success: true,
      count: classData.posts.length,
      data: classData.posts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch posts',
      error: error.message
    });
  }
};

// @desc    Delete a post
// @route   DELETE /api/classes/:id/posts/:postId
// @access  Private/Teacher
exports.deletePost = async (req, res) => {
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
        message: 'Only the class teacher can delete posts'
      });
    }
    
    classData.posts = classData.posts.filter(
      post => post._id.toString() !== req.params.postId
    );
    
    await classData.save();
    
    res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete post',
      error: error.message
    });
  }
};

// @desc    Add comment to post
// @route   POST /api/classes/:id/posts/:postId/comments
// @access  Private
exports.addComment = async (req, res) => {
  try {
    const { content } = req.body;
    const classData = await Class.findById(req.params.id);
    
    if (!classData) {
      return res.status(404).json({
        success: false,
        message: 'Class not found'
      });
    }
    
    const post = classData.posts.id(req.params.postId);
    
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }
    
    post.comments.push({
      author: req.user.id,
      content
    });
    
    await classData.save();
    await classData.populate('posts.comments.author', 'name email profileImage');
    
    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: post.comments[post.comments.length - 1]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to add comment',
      error: error.message
    });
  }
};

// @desc    Like or unlike a post
// @route   POST /api/classes/:id/posts/:postId/like
// @access  Private
exports.toggleLikePost = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    const post = classData.posts.id(req.params.postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    // Check if user is teacher or student in class
    const userId = req.user.id;
    const isTeacher = classData.teacher.toString() === userId;
    const isStudent = classData.students.some(s => s.toString() === userId);
    if (!isTeacher && !isStudent) {
      return res.status(403).json({ success: false, message: 'Only class members can like posts' });
    }

    const idx = post.likes ? post.likes.findIndex(u => u.toString() === userId) : -1;
    if (idx === -1) {
      // like
      post.likes = post.likes || [];
      post.likes.push(userId);
    } else {
      // unlike
      post.likes.splice(idx, 1);
    }    await classData.save();
    await classData.populate('posts.author posts.comments.author posts.likes', 'name email profileImage');

    res.status(200).json({ success: true, liked: idx === -1, likeCount: post.likes.length, data: post });
  } catch (error) {
    console.error('toggleLikePost error:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle like', error: error.message });
  }
};