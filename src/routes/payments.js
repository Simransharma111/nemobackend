
const router = require('express').Router();
const crypto = require('crypto');

const Payment = require('../models/Payment');
const auth = require('../middleware/auth');

const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Health',
  'Entertainment',
  'Other',
];

router.post('/upi-intent', auth, async (req, res, next) => {
  try {
    const merchantName = String(req.body.merchantName || '').trim();
    const merchantVpa = String(req.body.merchantVpa || '')
      .trim()
      .toLowerCase();
    const description = String(req.body.description || '').trim();
    const category = String(req.body.category || '').trim();
    const amount = Number(req.body.amount);

    if (!merchantName || merchantName.length > 80) {
      return res.status(400).json({ error: 'Enter a valid merchant name.' });
    }

    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(merchantVpa)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID.' });
    }

    if (!Number.isFinite(amount) || amount < 0.01 ||
        Math.round(amount * 100) !== amount * 100) {
      return res.status(400).json({ error: 'Enter a valid payment amount.' });
    }

    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Select a valid budget category.' });
    }

    if (!description || description.length > 120) {
      return res.status(400).json({ error: 'Enter a valid payment description.' });
    }

    const reference =
      `NEMO${Date.now()}${crypto.randomBytes(4).toString('hex')}`
        .toUpperCase();

    const payment = await Payment.create({
      userId: req.userId,
      merchantName,
      merchantVpa,
      amount,
      category,
      description,
      reference,
      status: 'initiated',
    });

    const params = new URLSearchParams({
      pa: merchantVpa,
      pn: merchantName,
      tr: reference,
      tn: description,
      am: amount.toFixed(2),
      cu: 'INR',
    });

    return res.status(201).json({
      message: 'Payment request created.',
      payment: {
        id: payment._id,
        reference,
        merchantName,
        merchantVpa,
        amount,
        category,
        description,
        status: payment.status,
      },
      upiUrl: `upi://pay?${params.toString()}`,
    });
  } catch (error) {
    next(error);
  }
});

// User-reported result. This is NOT independent payment verification.
router.post('/:id/report-paid', auth, async (req, res, next) => {
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found.' });
    }

    if (payment.status !== 'initiated') {
      return res.status(409).json({
        error: 'This payment can no longer be updated this way.',
      });
    }

    payment.status = 'user_reported';
    payment.reportedPaidAt = new Date();
    await payment.save();

    return res.json({
      message: 'Payment recorded as user-reported.',
      payment: {
        id: payment._id,
        reference: payment.reference,
        status: payment.status,
        verified: false,
      },
    });
  } catch (error) {
    next(error);
  }
});

// User reports that the payment was cancelled.
router.post('/:id/report-cancelled', auth, async (req, res, next) => {
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found.' });
    }

    if (payment.status !== 'initiated') {
      return res.status(409).json({
        error: 'This payment can no longer be updated.',
      });
    }

    payment.status = 'cancelled';
    await payment.save();

    return res.json({
      message: 'Payment marked as cancelled.',
      payment: {
        id: payment._id,
        status: payment.status,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Transaction history.
router.get('/', auth, async (req, res, next) => {
  try {
    const payments = await Payment.find({
      userId: req.userId,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-__v')
      .lean();

    return res.json({ payments });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
