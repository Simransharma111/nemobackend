const router = require('express').Router();
const User = require('../models/User');
const auth = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

router.get(
  '/me',
  auth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    res.json({
      user: { id: user._id, name: user.name, email: user.email, onboardingCompleted: user.onboardingCompleted },
    });
  })
);

module.exports = router;