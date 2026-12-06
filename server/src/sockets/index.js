const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { setIO } = require('../services/realtime');

// Attaches Socket.io to an HTTP server. Connections use the same JWT as the REST API:
//   io(url, { auth: { token } })
function attachSockets(httpServer) {
  // Mobile apps are not subject to browser CORS rules; restrict this once there is a web client.
  const io = new Server(httpServer, { cors: { origin: '*' } });

  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Not authenticated'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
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
