const http = require('http');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const app = require('../src/app');
const Offer = require('../src/models/Offer');
const { attachSockets } = require('../src/sockets');
const { setIO } = require('../src/services/realtime');
const { sweepExpiredOffers } = require('../src/services/dispatch');
const {
  signup,
  onlineCollector,
  createRequest,
  pendingOffer,
  acceptedJob,
} = require('./helpers');

let server;
let io;
let url;
const sockets = [];

beforeAll(async () => {
  server = http.createServer(app);
  io = attachSockets(server);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
  sockets.splice(0).forEach((socket) => socket.disconnect());
});

afterAll(async () => {
  setIO(null);
  await new Promise((resolve) => io.close(resolve));
});

// Connects as a user and records every event they receive
function listen(user) {
  const token = user.auth.Authorization.replace('Bearer ', '');
  const socket = connect(url, { auth: { token }, transports: ['websocket'] });
  sockets.push(socket);
  const received = [];
  socket.onAny((event, data) => received.push({ event, data }));
  return new Promise((resolve, reject) => {
    socket.on('ready', () => resolve(received));
    socket.on('connect_error', reject);
  });
}

function waitFor(received, event, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const hit = received.find((item) => item.event === event);
      if (hit) {
        clearInterval(timer);
        resolve(hit.data);
      } else if (Date.now() - started > timeout) {
        clearInterval(timer);
        reject(new Error(`Timed out waiting for "${event}"`));
      }
    }, 25);
  });
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('socket connections', () => {
  test('a connection without a token is refused', async () => {
    const socket = connect(url, { transports: ['websocket'] });
    sockets.push(socket);
    const error = await new Promise((resolve) => socket.on('connect_error', resolve));
    expect(error.message).toBe('Not authenticated');
  });

  test('a connection with a bad token is refused', async () => {
    const socket = connect(url, { auth: { token: 'nonsense' }, transports: ['websocket'] });
    sockets.push(socket);
    const error = await new Promise((resolve) => socket.on('connect_error', resolve));
    expect(error.message).toBe('Invalid or expired token');
  });
});

describe('live offers', () => {
  test('a collector is told about a new offer the moment it is created', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const events = await listen(collector);

    await createRequest(resident, { offeredPrice: 2500 });

    const data = await waitFor(events, 'offer:new');
    expect(data.offer.price).toBe(2500);
    expect(data.offer.round).toBe(1);
    expect(data.request.loadSize).toBe('full');
  });

  test('only the collector the offer is for hears it', async () => {
    const resident = await signup('resident');
    const near = await onlineCollector(4.8845, -1.7554);
    const far = await onlineCollector(4.9, -1.7554);
    const nearEvents = await listen(near);
    const farEvents = await listen(far);

    await createRequest(resident);

    await waitFor(nearEvents, 'offer:new');
    await pause(300);
    expect(farEvents.find((item) => item.event === 'offer:new')).toBeUndefined();
  });

  test('a counter-offer reaches the resident', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const events = await listen(resident);

    await createRequest(resident);
    const offer = await pendingOffer(collector);
    await request(app)
      .post(`/offers/${offer._id}/counter`)
      .set(collector.auth)
      .send({ price: 3000 });

    const data = await waitFor(events, 'offer:updated');
    expect(data.offer.price).toBe(3000);
    expect(data.offer.round).toBe(2);
    expect(data.offer.offeredBy).toBe('collector');
  });

  test('an offer that lapses is announced to the collector', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const events = await listen(collector);

    await createRequest(resident);
    const offer = await waitFor(events, 'offer:new');
    await Offer.updateOne({ _id: offer.offer.id }, { expiresAt: new Date(Date.now() - 1000) });
    await sweepExpiredOffers();

    const data = await waitFor(events, 'offer:expired');
    expect(data.offerId).toBe(offer.offer.id);
  });
});

describe('live job updates', () => {
  test('both people hear when the offer is accepted', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const residentEvents = await listen(resident);
    const collectorEvents = await listen(collector);

    await createRequest(resident);
    const offer = await pendingOffer(collector);
    await request(app).post(`/offers/${offer._id}/accept`).set(collector.auth);

    const forResident = await waitFor(residentEvents, 'request:updated');
    const forCollector = await waitFor(collectorEvents, 'request:updated');
    expect(forResident.request.status).toBe('accepted');
    expect(forResident.request.agreedPrice).toBe(2000);
    expect(forCollector.request.status).toBe('accepted');
  });

  test('the resident hears each step the collector takes', async () => {
    const { resident, collector, requestId } = await acceptedJob();
    const events = await listen(resident);

    await request(app)
      .post(`/requests/${requestId}/status`)
      .set(collector.auth)
      .send({ status: 'on_the_way' });

    const data = await waitFor(events, 'request:updated');
    expect(data.request.status).toBe('on_the_way');
  });

  test('the resident sees the collector move', async () => {
    const { resident, collector, requestId } = await acceptedJob();
    const events = await listen(resident);

    await request(app)
      .put('/collectors/me/location')
      .set(collector.auth)
      .send({ latitude: 4.8862, longitude: -1.7531 });

    const data = await waitFor(events, 'collector:location');
    expect(data.requestId).toBe(requestId);
    expect(data.location).toEqual({ latitude: 4.8862, longitude: -1.7531 });
  });

  test('a collector with no job does not trigger location events', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const events = await listen(resident);

    await request(app)
      .put('/collectors/me/location')
      .set(collector.auth)
      .send({ latitude: 4.8862, longitude: -1.7531 });

    await pause(300);
    expect(events.find((item) => item.event === 'collector:location')).toBeUndefined();
  });

  test('cancelling tells the collector the request is gone', async () => {
    const { resident, collector, requestId } = await acceptedJob();
    const events = await listen(collector);

    await request(app).post(`/requests/${requestId}/cancel`).set(resident.auth);

    const data = await waitFor(events, 'request:updated');
    expect(data.request.status).toBe('cancelled');
  });
});
