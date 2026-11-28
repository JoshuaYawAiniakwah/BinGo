require('dotenv').config();
const app = require('./app');
const connectDB = require('./db');
const { sweepExpiredOffers } = require('./services/dispatch');

const PORT = process.env.PORT || 4000;
const SWEEP_INTERVAL_MS = 5000;

async function start() {
  await connectDB(process.env.MONGODB_URI);
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  // Every few seconds, move on from offers nobody answered in time
  setInterval(() => {
    sweepExpiredOffers().catch((err) => console.error('Offer sweep failed:', err));
  }, SWEEP_INTERVAL_MS);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
