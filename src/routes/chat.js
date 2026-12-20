
const router = require('express').Router();

const auth = require('../middleware/auth');
const {
  sendMessage,
  getHistory,
  clearHistory,
} = require('../controllers/chatController');

// Send a message to Nemo.
router.post('/message', auth, sendMessage);

// Retrieve the user's previous conversations.
router.get('/history', auth, getHistory);

// Clear the user's chat history.
router.delete('/history', auth, clearHistory);

module.exports = router;
