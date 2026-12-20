
const router = require('express').Router();
const User = require('../models/User');
const auth = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

const employmentStatuses = [
  'employed',
  'self-employed',
  'student',
  'unemployed',
  'irregular',
  'other',
];

const incomeFrequencies = [
  'monthly',
  'weekly',
  'daily',
  'irregular',
  'none',
];

const incomeTypes = ['fixed', 'variable', 'mixed'];

const commitmentFrequencies = [
  'weekly',
  'monthly',
  'yearly',
  'one-time',
];

const allowedProfileFields = [
  'employmentStatus',
  'incomeFrequency',
  'incomeAmount',
  'incomeType',
  'payday',
  'additionalIncome',
  'commitments',
  'availableBalance',
  'savings',
  'emergencyFund',
  'savingsGoal',
  'savingsGoalAmount',
];

function validAmount(value) {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0;
}

function validateProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return 'A valid profile object is required';
  }

  if (
    profile.employmentStatus !== undefined &&
    !employmentStatuses.includes(profile.employmentStatus)
  ) {
    return 'Invalid employment status';
  }

  if (
    profile.incomeFrequency !== undefined &&
    !incomeFrequencies.includes(profile.incomeFrequency)
  ) {
    return 'Invalid income frequency';
  }

  if (
    profile.incomeType !== undefined &&
    profile.incomeType !== null &&
    !incomeTypes.includes(profile.incomeType)
  ) {
    return 'Invalid income type';
  }

  const amountFields = [
    'incomeAmount',
    'additionalIncome',
    'availableBalance',
    'savings',
    'emergencyFund',
    'savingsGoalAmount',
  ];

  for (const field of amountFields) {
    if (
      profile[field] !== undefined &&
      profile[field] !== null &&
      !validAmount(profile[field])
    ) {
      return `${field} must be a non-negative number`;
    }
  }

  if (
    profile.payday !== undefined &&
    profile.payday !== null &&
    (!Number.isInteger(profile.payday) ||
      profile.payday < 1 ||
      profile.payday > 31)
  ) {
    return 'Payday must be between 1 and 31';
  }

  if (
    profile.savingsGoal !== undefined &&
    (typeof profile.savingsGoal !== 'string' ||
      profile.savingsGoal.length > 100)
  ) {
    return 'Savings goal must be a string of at most 100 characters';
  }

  if (profile.commitments !== undefined) {
    if (!Array.isArray(profile.commitments) || profile.commitments.length > 30) {
      return 'Commitments must be an array containing at most 30 items';
    }

    for (const item of profile.commitments) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.category !== 'string' ||
        !item.category.trim() ||
        item.category.length > 50 ||
        !validAmount(item.amount) ||
        !commitmentFrequencies.includes(item.frequency) ||
        (item.name !== undefined &&
          (typeof item.name !== 'string' || item.name.length > 80))
      ) {
        return 'One or more commitments have invalid details';
      }
    }
  }

  return null;
}

router.get(
  '/me',
  auth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(401).json({ error: 'Account not found' });
    }

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        onboardingCompleted: user.onboardingCompleted,
      },
    });
  })
);

router.get(
  '/onboarding',
  auth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(401).json({ error: 'Account not found' });
    }

    res.json({
      onboardingCompleted: user.onboardingCompleted,
      profile: user.financialProfile,
    });
  })
);

router.put(
  '/onboarding',
  auth,
  asyncHandler(async (req, res) => {
    const { profile, step, complete } = req.body;

    const validationError = validateProfile(profile);

    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    if (
      step !== undefined &&
      (!Number.isInteger(step) || step < 1 || step > 4)
    ) {
      return res.status(400).json({ error: 'Invalid onboarding step' });
    }

    if (complete !== undefined && typeof complete !== 'boolean') {
      return res.status(400).json({ error: 'Invalid completion value' });
    }

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(401).json({ error: 'Account not found' });
    }

    const currentProfile = user.financialProfile.toObject();

    for (const field of allowedProfileFields) {
      if (Object.prototype.hasOwnProperty.call(profile, field)) {
        currentProfile[field] = profile[field];
      }
    }

    if (step !== undefined) {
      currentProfile.onboardingStep = step;
    }

    if (complete === true) {
      if (
        !currentProfile.employmentStatus ||
        !currentProfile.incomeFrequency ||
        currentProfile.availableBalance === null
      ) {
        return res.status(400).json({
          error: 'Please complete your employment, income and balance details',
        });
      }

      if (
        currentProfile.incomeFrequency !== 'none' &&
        currentProfile.incomeAmount === null
      ) {
        return res.status(400).json({
          error: 'Please enter your income amount',
        });
      }

      currentProfile.onboardingStep = 4;
      user.onboardingCompleted = true;
    }

    user.financialProfile = currentProfile;

    await user.save();

    res.json({
      message: 'Financial profile saved successfully',
      onboardingCompleted: user.onboardingCompleted,
      profile: user.financialProfile,
    });
  })
);

module.exports = router;
