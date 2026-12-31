// Seeds the initial admin user from environment variables.
// Run with: npm run seed:admin (which executes node src/scripts/seedAdmin.js)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seedAdmin = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, MONGODB_URI } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_NAME || !MONGODB_URI) {
    console.error('ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, MONGODB_URI must be set in .env.example');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI);
    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
      console.log('Admin user already exists');
      await mongoose.disconnect();
      return;
    }

    const user = new User({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash: ADMIN_PASSWORD, // pre-save hook will hash it
      role: 'ADMIN',
    });
    await user.save();
    console.log('Admin user created');
    await mongoose.disconnect();
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
};

seedAdmin();