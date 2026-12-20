const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => res.send('Nemo server running'));
app.use('/auth', require('./routes/auth'));
app.use('/', require('./routes/profile'));
app.use('/budget', require('./routes/budget'));
app.use('/payments', require('./routes/payments'));
app.use('/chat', require('./routes/chat'));
app.use(notFound);
app.use(errorHandler);

module.exports = app;