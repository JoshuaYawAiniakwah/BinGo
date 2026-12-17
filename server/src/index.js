require('dotenv').config();
const http = require('http');
const app = require('./app');
const connectDB = require('./db');
const { attachSockets } = require('./sockets');
const { sweepExpiredOffers } = require('./services/dispatch');

const PORT = process.env.PORT || 4000;
const SWEEP_INTERVAL_MS = 5000;

// Refuse to start with missing or weak settings, instead of failing in odd ways later
function checkEnvironment() {
  const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`Missing environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET must be at least 32 characters in production.');
    process.exit(1);
  }
}

async function start() {
  checkEnvironment();
  await connectDB(process.env.MONGODB_URI);

  // Express and Socket.io share one HTTP server
  const server = http.createServer(app);
  attachSockets(server);
  server.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  // Every few seconds, move on from offers nobody answered in time
  setInterval(() => {
    sweepExpiredOffers().catch((err) => console.error('Offer sweep failed:', err));
  }, SWEEP_INTERVAL_MS);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
