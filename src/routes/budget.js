
const router = require('express').Router();
const User = require('../models/User');
const auth = require('../middleware/auth');
const { createBudgetPlan } = require('../services/budgetService');

const ALLOWED_CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Health',
  'Entertainment',
  'Other',
];

function currentMonth() {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`;
}

// GET suggested and saved budget
router.get('/plan', auth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Account not found',
      });
    }

    const profile = user.financialProfile?.toObject
      ? user.financialProfile.toObject()
      : user.financialProfile || {};

    const suggestedBudget = createBudgetPlan(profile);

    const savedBudget =
      user.budgetPlan?.month === currentMonth()
        ? user.budgetPlan
        : null;

    return res.json({
      budget: suggestedBudget,
      savedBudget,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

// SAVE approved budget
router.put('/plan', auth, async (req, res, next) => {
  try {
    const { savingsSuggestion, categories } = req.body;

    if (
      typeof savingsSuggestion !== 'number' ||
      !Number.isFinite(savingsSuggestion) ||
      savingsSuggestion < 0
    ) {
      return res.status(400).json({
        error: 'Enter a valid savings amount.',
      });
    }

    if (!Array.isArray(categories) || categories.length !== ALLOWED_CATEGORIES.length) {
      return res.status(400).json({
        error: 'Please provide all budget categories.',
      });
    }

    const seenCategories = new Set();

    let categoryTotal = 0;

    for (const item of categories) {
      if (
        !item ||
        !ALLOWED_CATEGORIES.includes(item.category) ||
        seenCategories.has(item.category) ||
        typeof item.amount !== 'number' ||
        !Number.isFinite(item.amount) ||
        item.amount < 0
      ) {
        return res.status(400).json({
          error: 'One or more category budgets are invalid.',
        });
      }

      seenCategories.add(item.category);
      categoryTotal += item.amount;
    }

    if (seenCategories.size !== ALLOWED_CATEGORIES.length) {
      return res.status(400).json({
        error: 'All budget categories must be included.',
      });
    }

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        error: 'Account not found',
      });
    }

    const profile = user.financialProfile?.toObject
      ? user.financialProfile.toObject()
      : user.financialProfile || {};

    const suggestedBudget = createBudgetPlan(profile);

    if (suggestedBudget.status !== 'ready_for_review') {
      return res.status(400).json({
        error: 'Your financial profile needs attention before a budget can be saved.',
      });
    }

    const remaining =
      suggestedBudget.monthlyIncome -
      suggestedBudget.monthlyCommitments;

    if (savingsSuggestion > remaining) {
      return res.status(400).json({
        error: 'Savings cannot exceed the money remaining after commitments.',
      });
    }

    const flexibleBudget = Number(
      (remaining - savingsSuggestion).toFixed(2)
    );

    if (Math.abs(categoryTotal - flexibleBudget) > 0.01) {
      return res.status(400).json({
        error: 'Category budgets must add up to your flexible budget.',
        flexibleBudget,
        categoryTotal: Number(categoryTotal.toFixed(2)),
      });
    }

    user.budgetPlan = {
      month: currentMonth(),
      monthlyIncome: suggestedBudget.monthlyIncome,
      monthlyCommitments: suggestedBudget.monthlyCommitments,
      savingsSuggestion,
      flexibleBudget,
      categories: categories.map((item) => ({
        category: item.category,
        amount: Number(item.amount.toFixed(2)),
      })),
      acceptedAt: new Date(),
    };

    await user.save();

    return res.json({
      message: 'Your Smart Budget has been saved!',
      savedBudget: user.budgetPlan,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
