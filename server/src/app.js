const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const MINUTE = 60 * 1000;

// Requests allowed per address. Many phones on one mobile network can share a single
// public address, so these are generous: they stop floods and password guessing, not normal use.
const DEFAULT_LIMITS = { global: 600, login: 20, signup: 20 };

const parseList = (value) =>
  value
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

// Builds the Express app. Tests build their own copies with strict limits;
// everything else uses the default instance exported at the bottom.
function createApp(options = {}) {
  const env = process.env.NODE_ENV;
  const isProduction = env === 'production';
  // Rate limits are off in the test suite unless a test asks for them
  const limits = options.rateLimits ?? (env === 'test' ? null : DEFAULT_LIMITS);
  const corsOrigins = options.corsOrigins ?? parseList(process.env.CORS_ORIGINS);
  const restrictCors = isProduction || options.corsOrigins !== undefined;

  const app = express();

  // Behind a hosting proxy the real client address arrives in X-Forwarded-For, and Express
  // must be told how many proxies to trust, or every client looks like the proxy itself.
  // Set TRUST_PROXY to the right number for your host (see docs/security.md).
  const proxyHops = Number(process.env.TRUST_PROXY ?? (isProduction ? 1 : 0));
  if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);

  // Security headers, and no "X-Powered-By: Express"
  app.use(helmet());

  // Browsers from other websites get no access in production. Mobile apps are not affected by CORS.
  app.use(cors({ origin: restrictCors ? corsOrigins : true }));

  if (limits) {
    const common = {
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests. Please slow down and try again later.' },
    };
    app.use(rateLimit({ ...common, windowMs: 15 * MINUTE, limit: limits.global }));
    // Only failed logins count, so a real user is never locked out by their own successful logins
    app.use(
      '/auth/login',
      rateLimit({ ...common, windowMs: 15 * MINUTE, limit: limits.login, skipSuccessfulRequests: true })
    );
    app.use('/auth/signup', rateLimit({ ...common, windowMs: 60 * MINUTE, limit: limits.signup }));
  }

  // Nothing here needs a large body
  app.use(express.json({ limit: '10kb' }));

  app.use('/auth', require('./routes/auth'));
  app.use('/collectors', require('./routes/collectors'));
  app.use('/requests', require('./routes/requests'));
  app.use('/offers', require('./routes/offers'));
  app.use('/history', require('./routes/history'));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Temporary helper for finding the right TRUST_PROXY number. Off unless ENABLE_IP_DEBUG=true.
  if (process.env.ENABLE_IP_DEBUG === 'true') {
    app.get('/debug/ip', (req, res) => {
      res.json({ ip: req.ip, forwardedFor: req.headers['x-forwarded-for'] ?? null });
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Every error leaves as JSON, and details never reach the client
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body too large' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

const app = createApp();

module.exports = app;
module.exports.createApp = createApp;
