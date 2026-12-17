const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { setIO } = require('../services/realtime');

const parseList = (value) =>
  value
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

// Attaches Socket.io to an HTTP server. Connections use the same JWT as the REST API:
//   io(url, { auth: { token } })
function attachSockets(httpServer) {
  const io = new Server(httpServer, {
    // Browsers from other websites are refused in production; mobile apps are not subject to CORS
    cors: { origin: process.env.NODE_ENV === 'production' ? parseList(process.env.CORS_ORIGINS) : true },
    // Clients only listen, so there is no reason to accept large messages
    maxHttpBufferSize: 10000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Not authenticated'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      socket.user = { id: String(payload.id), role: payload.role };
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    // A private room per user: events are sent to a person, never to everyone
    socket.join(`user:${socket.user.id}`);
    socket.emit('ready', { userId: socket.user.id, role: socket.user.role });
  });

  setIO(io);
  return io;
}

module.exports = { attachSockets };
