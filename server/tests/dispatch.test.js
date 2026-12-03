const request = require('supertest');
const app = require('../src/app');
const Offer = require('../src/models/Offer');
const { PickupRequest } = require('../src/models/PickupRequest');
const { sweepExpiredOffers } = require('../src/services/dispatch');
const {
  signup,
  onlineCollector,
  createRequest,
  pendingOffer,
  accept,
} = require('./helpers');

// The request is made at (4.885, -1.755)
const NEAR = [4.8845, -1.7554]; // about 50 m away
const FAR = [4.9, -1.7554]; // about 1.7 km away

const statusOf = async (requestId) => (await PickupRequest.findById(requestId)).status;

describe('dispatch', () => {
  test('the nearest collector gets the offer first', async () => {
    const resident = await signup('resident');
    const far = await onlineCollector(...FAR);
    const near = await onlineCollector(...NEAR);

    const res = await createRequest(resident);

    expect(res.status).toBe(201);
    expect(res.body.request.status).toBe('searching');
    expect(await pendingOffer(near)).toBeDefined();
    expect(await pendingOffer(far)).toBeUndefined();
  });

  test('the offer carries the resident\'s opening price', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    await createRequest(resident, { offeredPrice: 2500 });

    const offer = await pendingOffer(collector);
    expect(offer.price).toBe(2500);
    expect(offer.round).toBe(1);
    expect(offer.offeredBy).toBe('resident');
  });

  test('declining passes the request to the next collector', async () => {
    const resident = await signup('resident');
    const near = await onlineCollector(...NEAR);
    const far = await onlineCollector(...FAR);
    await createRequest(resident);

    const offer = await pendingOffer(near);
    await request(app).post(`/offers/${offer._id}/decline`).set(near.auth);

    expect(await pendingOffer(far)).toBeDefined();
    expect(await pendingOffer(near)).toBeUndefined();
  });

  test('with nobody online the request ends as no_collectors_found', async () => {
    const resident = await signup('resident');
    const res = await createRequest(resident);

    expect(res.body.request.status).toBe('no_collectors_found');
  });

  test('when the last collector declines, no_collectors_found', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const created = await createRequest(resident);

    const offer = await pendingOffer(collector);
    await request(app).post(`/offers/${offer._id}/decline`).set(collector.auth);

    expect(await statusOf(created.body.request._id)).toBe('no_collectors_found');
  });

  test('an unanswered offer expires and moves on', async () => {
    const resident = await signup('resident');
    const near = await onlineCollector(...NEAR);
    const far = await onlineCollector(...FAR);
    await createRequest(resident);

    const offer = await pendingOffer(near);
    // Pretend the 20 seconds have passed
    await Offer.updateOne({ _id: offer._id }, { expiresAt: new Date(Date.now() - 1000) });
    await sweepExpiredOffers();

    expect(await pendingOffer(far)).toBeDefined();
    expect((await Offer.findById(offer._id)).status).toBe('expired');
  });

  test('an expired offer can no longer be accepted', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    await createRequest(resident);

    const offer = await pendingOffer(collector);
    await Offer.updateOne({ _id: offer._id }, { expiresAt: new Date(Date.now() - 1000) });
    const res = await accept(collector, offer._id);

    expect(res.status).toBe(409);
  });

  test('a collector who is busy with a job gets no new offers', async () => {
    const resident1 = await signup('resident');
    const resident2 = await signup('resident');
    const collector = await onlineCollector();

    await createRequest(resident1);
    const offer = await pendingOffer(collector);
    await accept(collector, offer._id);

    const second = await createRequest(resident2);
    expect(second.body.request.status).toBe('no_collectors_found');
  });

  test('cancelling a request voids its pending offer', async () => {
    const resident = await signup('resident');
    const collector = await onlineCollector();
    const created = await createRequest(resident);
    const offer = await pendingOffer(collector);

    await request(app)
      .post(`/requests/${created.body.request._id}/cancel`)
      .set(resident.auth);

    expect((await Offer.findById(offer._id)).status).toBe('expired');
    expect(await accept(collector, offer._id).then((r) => r.status)).toBe(409);
  });

  test('a resident can only have one active request', async () => {
    const resident = await signup('resident');
    await onlineCollector();
    await createRequest(resident);
    const second = await createRequest(resident);

    expect(second.status).toBe(409);
  });
});
