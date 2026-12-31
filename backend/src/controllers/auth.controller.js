const User = require('../models/User');
const { signToken } = require('../utils/jwt');
const { AppError } = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { isNonEmptyString, isValidEmail } = require('../utils/validators');

// POST /api/auth/register — public. Always creates a STUDENT account;
// any role sent in the body is ignored.
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!isNonEmptyString(name)) throw new AppError('Name is required.', 400);
  if (!isValidEmail(email)) throw new AppError('A valid email is required.', 400);
  if (typeof password !== 'string' || password.length < 6) {
    throw new AppError('Password must be at least 6 characters.', 400);
  }

  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash: password,
    role: 'STUDENT',
  });

  const token = signToken(user);
  res.status(201).json({ token, user });
});

// POST /api/auth/login — public. Verifies credentials, returns JWT + user.
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!isValidEmail(email) || typeof password !== 'string') {
    throw new AppError('Email and password are required.', 400);
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user) throw new AppError('Invalid email or password.', 401);

  const ok = await user.comparePassword(password);
  if (!ok) throw new AppError('Invalid email or password.', 401);

  const token = signToken(user);
  res.json({ token, user });
});

// GET /api/auth/me — protected. Returns the current user.
exports.me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new AppError('Not authenticated.', 401);
  res.json(user);
});
