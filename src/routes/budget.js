
const router = require('express').Router();
const User = require('../models/User');
const auth = require('../middleware/auth');
const { createBudgetPlan } = require('../services/budgetService');

router.get('/plan', auth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('financialProfile');

    if (!user) {
      return res.status(404).json({
        error: 'Account not found',
      });
    }

    const profile = user.financialProfile?.toObject
      ? user.financialProfile.toObject()
      : user.financialProfile || {};

    const budget = createBudgetPlan(profile);

    return res.json({
      budget,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
