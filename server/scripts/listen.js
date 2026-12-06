// Watch a user's live events from the terminal.
// Usage: node scripts/listen.js <phone> <password> [serverUrl]
const { io } = require('socket.io-client');

const [phone, password, base = 'http://localhost:4000'] = process.argv.slice(2);
if (!phone || !password) {
  console.log('Usage: node scripts/listen.js <phone> <password> [serverUrl]');
  process.exit(1);
}

(async () => {
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, password }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.log('Login failed:', body);
    process.exit(1);
  }

  const socket = io(base, { auth: { token: body.token } });
  socket.on('ready', (info) => console.log(`Connected as ${info.role} (${info.userId}). Waiting for events...`));
  socket.on('connect_error', (err) => console.log('Connection refused:', err.message));
  socket.onAny((event, data) => {
    console.log(`\n[${new Date().toLocaleTimeString()}] ${event}`);
    console.log(JSON.stringify(data, null, 2));
  });
})();
