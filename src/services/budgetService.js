
const MONTHS_PER_YEAR = 12;

const CATEGORY_ALLOCATIONS = [
  { category: 'Food', percentage: 35 },
  { category: 'Transport', percentage: 15 },
  { category: 'Shopping', percentage: 15 },
  { category: 'Health', percentage: 10 },
  { category: 'Entertainment', percentage: 10 },
  { category: 'Other', percentage: 15 },
];

function getMonthlyIncome(profile) {
  const amount = Number(profile.incomeAmount || 0);

  switch (profile.incomeFrequency) {
    case 'monthly':
      return amount;
    case 'weekly':
      return (amount * 52) / MONTHS_PER_YEAR;
    case 'daily':
      return (amount * 365) / MONTHS_PER_YEAR;
    case 'none':
      return 0;
    case 'irregular':
      return null;
    default:
      return null;
  }
}

function getMonthlyCommitment(commitment) {
  const amount = Number(commitment.amount || 0);

  switch (commitment.frequency) {
    case 'weekly':
      return (amount * 52) / MONTHS_PER_YEAR;
    case 'monthly':
      return amount;
    case 'yearly':
      return amount / MONTHS_PER_YEAR;
    default:
      return 0;
  }
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function createBudgetPlan(profile) {
  const monthlyIncome = getMonthlyIncome(profile);

  const commitments = (profile.commitments || []).map((item) => ({
    name: item.name || item.category,
    category: item.category,
    frequency: item.frequency,
    originalAmount: item.amount,
    monthlyAmount: roundMoney(getMonthlyCommitment(item)),
  }));

  const monthlyCommitments = roundMoney(
    commitments.reduce((total, item) => total + item.monthlyAmount, 0)
  );

  if (monthlyIncome === null) {
    return {
      status: 'needs_income_estimate',
      message:
        'Your income is irregular. Add an estimated monthly income before Nemo creates a monthly spending plan.',
      monthlyIncome: null,
      monthlyCommitments,
      commitments,
      savingsSuggestion: 0,
      flexibleBudget: null,
      categories: [],
    };
  }

  const remainingAfterCommitments = roundMoney(
    monthlyIncome - monthlyCommitments
  );

  if (remainingAfterCommitments <= 0) {
    return {
      status: 'commitments_exceed_income',
      message:
        'Your regular commitments use all or more than your estimated monthly income. Nemo recommends reviewing your commitments before setting spending limits.',
      monthlyIncome: roundMoney(monthlyIncome),
      monthlyCommitments,
      commitments,
      savingsSuggestion: 0,
      flexibleBudget: 0,
      shortfall: Math.abs(remainingAfterCommitments),
      categories: CATEGORY_ALLOCATIONS.map((item) => ({
        category: item.category,
        percentage: item.percentage,
        amount: 0,
      })),
    };
  }

  // Initial suggestion only. The user can review and change this.
  const savingsSuggestion = roundMoney(
    Math.min(monthlyIncome * 0.10, remainingAfterCommitments * 0.20)
  );

  const flexibleBudget = roundMoney(
    remainingAfterCommitments - savingsSuggestion
  );

  let allocated = 0;

  const categories = CATEGORY_ALLOCATIONS.map((item, index) => {
    const amount =
      index === CATEGORY_ALLOCATIONS.length - 1
        ? roundMoney(flexibleBudget - allocated)
        : roundMoney(flexibleBudget * item.percentage / 100);

    allocated = roundMoney(allocated + amount);

    return {
      category: item.category,
      percentage: item.percentage,
      amount,
    };
  });

  return {
    status: 'ready_for_review',
    message: 'Your suggested monthly budget is ready for review.',
    monthlyIncome: roundMoney(monthlyIncome),
    monthlyCommitments,
    commitments,
    savingsSuggestion,
    flexibleBudget,
    categories,
    note:
      'Category allocations and savings are initial suggestions, not confirmed spending limits. Review them before accepting.',
  };
}

module.exports = { createBudgetPlan };
