const request = require('supertest');
const app = require('../src/app');
const { PickupRequest } = require('../src/models/PickupRequest');
const {
  signup,
  onlineCollector,
  createRequest,
  pendingOffer,
  accept,
} = require('./helpers');

const counter = (user, offerId, price) =>
  request(app).post(`/offers/${offerId}/counter`).set(user.auth).send({ price });

// The offer currently waiting for the resident to answer
async function offerForResident(resident, requestId) {
  const res = await request(app).get(`/offers/request/${requestId}`).set(resident.auth);
  return res.body.offers.find((offer) => offer.status === 'pending');
}

async function setup() {
  const resident = await signup('resident');
  const collector = await onlineCollector();
  const created = await createRequest(resident, { offeredPrice: 2000 });
  const offer = await pendingOffer(collector);
  return { resident, collector, requestId: created.body.request._id, offer };
}

describe('negotiation', () => {
  test('accepting locks the price and assigns the collector', async () => {
    const { collector, requestId, offer } = await setup();

    const res = await accept(collector, offer._id);

    expect(res.status).toBe(200);
    expect(res.body.request.status).toBe('accepted');
    expect(res.body.request.agreedPrice).toBe(2000);
    expect(res.body.request.collector).toBe(collector.id);
    expect((await PickupRequest.findById(requestId)).agreedPrice).toBe(2000);
  });

  test('a counter-offer the resident accepts sets the final price', async () => {
    const { resident, collector, requestId, offer } = await setup();

    const countered = await counter(collector, offer._id, 3000);
    expect(countered.status).toBe(201);
    expect(countered.body.offer.round).toBe(2);
    expect(countered.body.offer.offeredBy).toBe('collector');

    const waiting = await offerForResident(resident, requestId);
    const res = await accept(resident, waiting._id);

    expect(res.body.request.agreedPrice).toBe(3000);
    expect(res.body.request.collector).toBe(collector.id);
  });

  test('negotiation stops after three rounds', async () => {
    const { resident, collector, requestId, offer } = await setup();

    await counter(collector, offer._id, 3000); // round 2
    const waiting = await offerForResident(resident, requestId);
    await counter(resident, waiting._id, 2500); // round 3

    const last = await pendingOffer(collector);
    expect(last.round).toBe(3);

    const tooMany = await counter(collector, last._id, 2800);
    expect(tooMany.status).toBe(409);

    const res = await accept(collector, last._id);
    expect(res.body.request.agreedPrice).toBe(2500);
  });

  test('the resident cannot answer the collector\'s offer', async () => {
    const { resident, offer } = await setup();

    const res = await accept(resident, offer._id);
    expect(res.status).toBe(404);
  });

  test('a different collector cannot answer someone else\'s offer', async () => {
    const { offer } = await setup();
    const stranger = await onlineCollector(4.95, -1.7554);

    const res = await accept(stranger, offer._id);
    expect(res.status).toBe(404);
  });

  test('an offer can only be accepted once', async () => {
    const { collector, offer } = await setup();

    await accept(collector, offer._id);
    const again = await accept(collector, offer._id);

    expect(again.status).toBe(409);
  });

  test('a counter-offer price must be valid', async () => {
    const { collector, offer } = await setup();

    expect((await counter(collector, offer._id, -5)).status).toBe(400);
    expect((await counter(collector, offer._id, 12.5)).status).toBe(400);
  });
});
