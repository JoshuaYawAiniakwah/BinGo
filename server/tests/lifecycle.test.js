const request = require('supertest');
const app = require('../src/app');
const CollectorProfile = require('../src/models/CollectorProfile');
const { acceptedJob, signup } = require('./helpers');

const move = (collector, id, status) =>
  request(app).post(`/requests/${id}/status`).set(collector.auth).send({ status });
const post = (user, path) => request(app).post(path).set(user.auth);
const rate = (user, id, score) =>
  request(app).post(`/requests/${id}/rating`).set(user.auth).send({ score });

describe('pickup lifecycle', () => {
  test('a pickup goes through every step to completed and paid', async () => {
    const { resident, collector, requestId } = await acceptedJob();

    expect((await move(collector, requestId, 'on_the_way')).status).toBe(200);
    expect((await move(collector, requestId, 'arrived')).status).toBe(200);
    expect((await move(collector, requestId, 'collected')).status).toBe(200);
    expect((await post(collector, `/requests/${requestId}/payment`)).status).toBe(200);

    const done = await post(resident, `/requests/${requestId}/confirm`);
    expect(done.status).toBe(200);
    expect(done.body.request.status).toBe('completed');
    expect(done.body.request.paymentStatus).toBe('paid');
    expect(done.body.request.completedAt).toBeDefined();
  });

  test('steps cannot be skipped', async () => {
    const { collector, requestId } = await acceptedJob();

    const res = await move(collector, requestId, 'collected');
    expect(res.status).toBe(409);
  });

  test('steps cannot be repeated or reversed', async () => {
    const { collector, requestId } = await acceptedJob();

    await move(collector, requestId, 'on_the_way');
    await move(collector, requestId, 'arrived');

    expect((await move(collector, requestId, 'arrived')).status).toBe(409);
    expect((await move(collector, requestId, 'on_the_way')).status).toBe(409);
  });

  test('a resident cannot move the job forward', async () => {
    const { resident, requestId } = await acceptedJob();

    const res = await move(resident, requestId, 'on_the_way');
    expect(res.status).toBe(403);
  });

  test('payment only after collection, and only once', async () => {
    const { collector, requestId } = await acceptedJob();
    const pay = () => post(collector, `/requests/${requestId}/payment`);

    expect((await pay()).status).toBe(409); // too early

    await move(collector, requestId, 'on_the_way');
    await move(collector, requestId, 'arrived');
    await move(collector, requestId, 'collected');

    expect((await pay()).status).toBe(200);
    expect((await pay()).status).toBe(409); // already paid
  });

  test('the resident cannot confirm before collection', async () => {
    const { resident, requestId } = await acceptedJob();

    const res = await post(resident, `/requests/${requestId}/confirm`);
    expect(res.status).toBe(409);
  });

  test('tracking shows the collector while they are on the way', async () => {
    const { resident, collector, requestId } = await acceptedJob();

    const res = await request(app)
      .get(`/requests/${requestId}/tracking`)
      .set(resident.auth);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('accepted');
    expect(res.body.collector.location.coordinates).toEqual([-1.7554, 4.8845]);

    // The collector is not allowed to use the resident's tracking view
    const other = await request(app)
      .get(`/requests/${requestId}/tracking`)
      .set(collector.auth);
    expect(other.status).toBe(403);
  });

  test('a resident can still cancel while the collector is on the way', async () => {
    const { resident, collector, requestId } = await acceptedJob();

    await move(collector, requestId, 'on_the_way');
    expect((await post(resident, `/requests/${requestId}/cancel`)).status).toBe(200);
  });

  test('cancelling is blocked after arrival', async () => {
    const { resident, collector, requestId } = await acceptedJob();

    await move(collector, requestId, 'on_the_way');
    await move(collector, requestId, 'arrived');

    expect((await post(resident, `/requests/${requestId}/cancel`)).status).toBe(409);
  });

  test('only the two people involved can see a request', async () => {
    const { requestId } = await acceptedJob();
    const stranger = await signup('resident');

    const res = await request(app).get(`/requests/${requestId}`).set(stranger.auth);
    expect(res.status).toBe(404);
  });
});

describe('ratings', () => {
  async function completedJob() {
    const job = await acceptedJob();
    await move(job.collector, job.requestId, 'on_the_way');
    await move(job.collector, job.requestId, 'arrived');
    await move(job.collector, job.requestId, 'collected');
    await post(job.resident, `/requests/${job.requestId}/confirm`);
    return job;
  }

  test('a pickup can only be rated once it is completed', async () => {
    const { resident, requestId } = await acceptedJob();

    expect((await rate(resident, requestId, 5)).status).toBe(409);
  });

  test('each side rates once, and the collector average updates', async () => {
    const { resident, collector, requestId } = await completedJob();

    expect((await rate(resident, requestId, 5)).status).toBe(201);
    expect((await rate(resident, requestId, 1)).status).toBe(409); // already rated
    expect((await rate(collector, requestId, 4)).status).toBe(201);

    const profile = await CollectorProfile.findOne({ user: collector.id });
    expect(profile.ratingAverage).toBe(5);
    expect(profile.ratingCount).toBe(1);
  });

  test('scores must be between 1 and 5', async () => {
    const { resident, requestId } = await completedJob();

    expect((await rate(resident, requestId, 9)).status).toBe(400);
    expect((await rate(resident, requestId, 0)).status).toBe(400);
  });
});
