// Holds the Socket.io server so the rest of the code can push events to a user
// without knowing anything about sockets. When sockets are not running (for
// example in the REST tests), emitting does nothing.
let io = null;

function setIO(instance) {
  io = instance;
}

function emitToUser(userId, event, data) {
  if (!io || !userId) return;
  try {
    io.to(`user:${String(userId)}`).emit(event, data);
  } catch (err) {
    // A failed notification must never break the request that triggered it
    console.error(`Could not emit ${event}:`, err.message);
  }
}

module.exports = { setIO, emitToUser };
