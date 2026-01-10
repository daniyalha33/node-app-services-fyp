// scripts/seedAdmin.js
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: 'admin' });
    
    if (existingAdmin) {
      console.log('Admin already exists:', existingAdmin.email);
      process.exit(0);
    }

    // Create default admin
    const admin = await User.create({
      email: 'admin@imaginginsight.com',
      name: 'System Admin',
      password: 'Admin@123',
      role: 'admin',
      isApproved: true,
      isActive: true
    });

    console.log('Admin created successfully!');
    console.log('Email:', admin.email);
    console.log('Password: Admin@123');
    console.log('Please change the password after first login!');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin:', error);
    process.exit(1);
  }
};

seedAdmin();