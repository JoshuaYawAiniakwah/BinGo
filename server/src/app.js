const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/auth', require('./routes/auth'));
app.use('/collectors', require('./routes/collectors'));
app.use('/requests', require('./routes/requests'));
app.use('/offers', require('./routes/offers'));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

module.exports = app;
