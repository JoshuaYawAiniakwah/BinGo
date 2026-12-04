const request = require('supertest');
const app = require('../src/app');

let counter = 0;

// Creates a user and returns their id and an auth header
async function signup(role) {
  counter += 1;
  const phone = `024${String(1000000 + counter)}`; // 0 + 9 digits
  const res = await request(app)
    .post('/auth/signup')
    .send({ name: `${role} ${counter}`, phone, password: 'password123', role });
  return {
    id: res.body.user.id,
    auth: { Authorization: `Bearer ${res.body.token}` },
  };
}

// A collector with a profile who is online at the given spot (default: central Takoradi)
async function onlineCollector(latitude = 4.8845, longitude = -1.7554) {
  const collector = await signup('collector');
  await request(app)
    .put('/collectors/me/profile')
    .set(collector.auth)
    .send({ vehicleType: 'tricycle' });
  await request(app)
    .patch('/collectors/me/status')
    .set(collector.auth)
    .send({ isOnline: true, latitude, longitude });
  return collector;
}

function createRequest(resident, overrides = {}) {
  return request(app)
    .post('/requests')
    .set(resident.auth)
    .send({
      loadSize: 'full',
      latitude: 4.885,
      longitude: -1.755,
      offeredPrice: 2000,
      ...overrides,
    });
}

// The first offer waiting in a collector's inbox
async function pendingOffer(collector) {
  const res = await request(app).get('/offers/incoming').set(collector.auth);
  return res.body.offers[0];
}

function accept(user, offerId) {
  return request(app).post(`/offers/${offerId}/accept`).set(user.auth);
}

// A resident and collector who have agreed on a job (status: accepted)
async function acceptedJob() {
  const resident = await signup('resident');
  const collector = await onlineCollector();
  const created = await createRequest(resident);
  const offer = await pendingOffer(collector);
  await accept(collector, offer._id);
  return { resident, collector, requestId: created.body.request._id };
}

module.exports = {
  signup,
  onlineCollector,
  createRequest,
  pendingOffer,
  accept,
  acceptedJob,
};
