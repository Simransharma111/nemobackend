
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errors');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { id: id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: '30d' }
  );
};

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  onboardingCompleted: user.onboardingCompleted,
});

// SIGNUP
router.post(
  '/signup',
  asyncHandler(async (req, res) => {
    const name = typeof req.body.name === 'string'
      ? req.body.name.trim()
      : '';

    const email = typeof req.body.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';

    const password = typeof req.body.password === 'string'
      ? req.body.password
      : '';

    if (!name) {
      return res.status(400).json({
        error: 'Please enter your name.',
      });
    }

    if (name.length > 80) {
      return res.status(400).json({
        error: 'Name cannot exceed 80 characters.',
      });
    }

    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters.',
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        error: 'Password is too long.',
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        error: 'This email is already registered.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    return res.status(201).json({
      token: signToken(user._id),
      user: publicUser(user),
    });
  })
);

// LOGIN
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = typeof req.body.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';

    const password = typeof req.body.password === 'string'
      ? req.body.password
      : '';

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        error: 'Wrong email or password.',
      });
    }

    return res.json({
      token: signToken(user._id),
      user: publicUser(user),
    });
  })
);

module.exports = router;
