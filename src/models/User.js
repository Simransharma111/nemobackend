
const mongoose = require('mongoose');

const commitmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    frequency: {
      type: String,
      enum: ['weekly', 'monthly', 'yearly', 'one-time'],
      required: true,
    },
  },
  { _id: true }
);

const categoryBudgetSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const budgetPlanSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
    },
    monthlyIncome: {
      type: Number,
      required: true,
      min: 0,
    },
    monthlyCommitments: {
      type: Number,
      required: true,
      min: 0,
    },
    savingsSuggestion: {
      type: Number,
      required: true,
      min: 0,
    },
    flexibleBudget: {
      type: Number,
      required: true,
      min: 0,
    },
    categories: {
      type: [categoryBudgetSchema],
      default: [],
    },
    acceptedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const financialProfileSchema = new mongoose.Schema(
  {
    employmentStatus: {
      type: String,
      enum: [
        'employed',
        'self-employed',
        'student',
        'unemployed',
        'irregular',
        'other',
      ],
      default: null,
    },
    incomeFrequency: {
      type: String,
      enum: ['monthly', 'weekly', 'daily', 'irregular', 'none'],
      default: null,
    },
    incomeAmount: {
      type: Number,
      min: 0,
      default: null,
    },
    incomeType: {
      type: String,
      enum: ['fixed', 'variable', 'mixed'],
      default: null,
    },
    payday: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    additionalIncome: {
      type: Number,
      min: 0,
      default: 0,
    },
    commitments: {
      type: [commitmentSchema],
      default: [],
    },
    availableBalance: {
      type: Number,
      min: 0,
      default: null,
    },
    savings: {
      type: Number,
      min: 0,
      default: 0,
    },
    emergencyFund: {
      type: Number,
      min: 0,
      default: 0,
    },
    savingsGoal: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    savingsGoalAmount: {
      type: Number,
      min: 0,
      default: 0,
    },
    onboardingStep: {
      type: Number,
      min: 1,
      max: 4,
      default: 1,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    financialProfile: {
      type: financialProfileSchema,
      default: () => ({}),
    },
    budgetPlan: {
      type: budgetPlanSchema,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
