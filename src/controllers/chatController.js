
const User = require('../models/User');
const Payment = require('../models/Payment');
const ChatMessage = require('../models/ChatMessage');
const { generateNemoReply } = require('../services/geminiService');

const MAX_MESSAGE_LENGTH = 2000;

function getIndiaMonthStart(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year').value;
  const month = parts.find((part) => part.type === 'month').value;

  return new Date(`${year}-${month}-01T00:00:00+05:30`);
}

async function getFinancialContext(userId) {
  const user = await User.findById(userId)
    .select('name onboardingCompleted financialProfile budgetPlan')
    .lean();

  if (!user) {
    const error = new Error('User not found.');
    error.status = 404;
    throw error;
  }

  const now = new Date();
  const monthStart = getIndiaMonthStart(now);

  const paymentFilter = {
    userId,
    createdAt: { $gte: monthStart, $lte: now },
    status: { $in: ['user_reported', 'succeeded'] },
  };

  const [spendingByCategory, recentPayments] = await Promise.all([
    Payment.aggregate([
      { $match: paymentFilter },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          transactionCount: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]),

    Payment.find(paymentFilter)
      .sort({ createdAt: -1 })
      .limit(10)
      .select('amount category status createdAt')
      .lean(),
  ]);

  const monthlySpending = spendingByCategory.reduce(
    (total, item) => total + item.total,
    0
  );

  const financialProfile = user.financialProfile || {};

  return {
    name: user.name,
    onboardingCompleted: user.onboardingCompleted,

    financialProfile: {
      employmentStatus: financialProfile.employmentStatus,
      incomeFrequency: financialProfile.incomeFrequency,
      incomeAmount: financialProfile.incomeAmount,
      incomeType: financialProfile.incomeType,
      payday: financialProfile.payday,
      additionalIncome: financialProfile.additionalIncome,
      commitments: financialProfile.commitments || [],
      availableBalance: financialProfile.availableBalance,
      savings: financialProfile.savings,
      emergencyFund: financialProfile.emergencyFund,
      savingsGoal: financialProfile.savingsGoal,
      savingsGoalAmount: financialProfile.savingsGoalAmount,
    },

    acceptedBudget: user.budgetPlan || null,

    currentMonthSpending: {
      monthStart,
      calculatedAt: now,
      total: Number(monthlySpending.toFixed(2)),
      transactionCount: spendingByCategory.reduce(
        (total, item) => total + item.transactionCount,
        0
      ),
      categories: spendingByCategory.map((item) => ({
        category: item._id,
        amount: Number(item.total.toFixed(2)),
        transactionCount: item.transactionCount,
      })),
    },

    recentPayments: recentPayments.map((payment) => ({
      amount: payment.amount,
      category: payment.category,
      status: payment.status,
      date: payment.createdAt,
    })),

    paymentDataNote:
      'Spending includes only succeeded and user-reported payments. User-reported payments are not independently verified. Initiated and cancelled payments are excluded. This data covers the current calendar month in India.',
  };
}

async function sendMessage(req, res) {
  let savedUserMessage;

  try {
    const message = typeof req.body.message === 'string'
      ? req.body.message.trim()
      : '';

    if (!message || message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        error: `Message must contain between 1 and ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    const [financialContext, previousMessages] = await Promise.all([
      getFinancialContext(req.userId),

      ChatMessage.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('role content')
        .lean(),
    ]);

    const history = previousMessages.reverse().map((item) => ({
      role: item.role,
      content: item.content,
    }));

    savedUserMessage = await ChatMessage.create({
      userId: req.userId,
      role: 'user',
      content: message,
    });

    const reply = await generateNemoReply({
      financialContext,
      history,
      message,
    });

    const savedAssistantMessage = await ChatMessage.create({
      userId: req.userId,
      role: 'assistant',
      content: reply,
    });

    return res.status(200).json({
      reply,
      messages: [
        {
          id: savedUserMessage._id,
          role: savedUserMessage.role,
          content: savedUserMessage.content,
          createdAt: savedUserMessage.createdAt,
        },
        {
          id: savedAssistantMessage._id,
          role: savedAssistantMessage.role,
          content: savedAssistantMessage.content,
          createdAt: savedAssistantMessage.createdAt,
        },
      ],
    });
  } catch (error) {
    if (savedUserMessage) {
      await ChatMessage.deleteOne({
        _id: savedUserMessage._id,
        userId: req.userId,
      }).catch(() => {});
    }

    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }

    console.error('Nemo chat error:', error.message);

    return res.status(503).json({
      error: 'Nemo is temporarily unavailable. Please try again.',
    });
  }
}

async function getHistory(req, res) {
  try {
    const messages = await ChatMessage.find({
      userId: req.userId,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('role content createdAt')
      .lean();

    return res.json({
      messages: messages.reverse().map((message) => ({
        id: message._id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      })),
    });
  } catch (error) {
    console.error('Chat history error:', error.message);

    return res.status(500).json({
      error: 'Unable to load chat history.',
    });
  }
}

async function clearHistory(req, res) {
  try {
    await ChatMessage.deleteMany({
      userId: req.userId,
    });

    return res.json({
      message: 'Chat history cleared.',
    });
  } catch (error) {
    console.error('Clear chat history error:', error.message);

    return res.status(500).json({
      error: 'Unable to clear chat history.',
    });
  }
}

module.exports = {
  sendMessage,
  getHistory,
  clearHistory,
};
