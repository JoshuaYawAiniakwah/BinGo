const request = require('supertest');
const app = require('../src/app');
const { PickupRequest } = require('../src/models/PickupRequest');
const { signup, createRequest, onlineCollector, acceptedJob } = require('./helpers');

const history = (user, query = '') => request(app).get(`/history${query}`).set(user.auth);
const move = (collector, id, status) =>
  request(app).post(`/requests/${id}/status`).set(collector.auth).send({ status });
const post = (user, path) => request(app).post(path).set(user.auth);
const rate = (user, id, score) =>
  request(app).post(`/requests/${id}/rating`).set(user.auth).send({ score });

async function completedJob() {
  const job = await acceptedJob();
  await move(job.collector, job.requestId, 'on_the_way');
  await move(job.collector, job.requestId, 'arrived');
  await move(job.collector, job.requestId, 'collected');
  await post(job.resident, `/requests/${job.requestId}/confirm`);
  return job;
}

describe('history', () => {
  test("a completed pickup shows up for both people, with the other person's name", async () => {
    const { resident, collector } = await completedJob();

    const forResident = await history(resident);
    const forCollector = await history(collector);

    expect(forResident.status).toBe(200);
    expect(forResident.body.items).toHaveLength(1);
    expect(forResident.body.items[0]).toMatchObject({ status: 'completed', price: 2000 });
    expect(forResident.body.items[0].counterpart.name).toMatch(/^collector \d+$/);

    expect(forCollector.body.items).toHaveLength(1);
    expect(forCollector.body.items[0].counterpart.name).toMatch(/^resident \d+$/);
  });

  test('pickups still in progress are not listed', async () => {
    const { resident, collector } = await acceptedJob();

    expect((await history(resident)).body.items).toHaveLength(0);
    expect((await history(collector)).body.items).toHaveLength(0);
  });

  test('cancelled and unmatched requests are listed too, newest first', async () => {
    const resident = await signup('resident');

    // Nobody is online, so the first request finds no collector
    await createRequest(resident);
    await onlineCollector();
    const second = await createRequest(resident);
    await post(resident, `/requests/${second.body.request._id}/cancel`);

    const { body } = await history(resident);
    expect(body.items.map((item) => item.status)).toEqual(['cancelled', 'no_collectors_found']);
  });

  test("ratings are shown from each person's point of view", async () => {
    const { resident, collector, requestId } = await completedJob();
    await rate(resident, requestId, 5);
    await rate(collector, requestId, 4);

    const forResident = (await history(resident)).body.items[0];
    const forCollector = (await history(collector)).body.items[0];

    expect(forResident.rating).toEqual({ given: 5, received: 4 });
    expect(forCollector.rating).toEqual({ given: 4, received: 5 });
  });

  test('a pickup that has not been rated yet says so', async () => {
    const { resident } = await completedJob();

    const item = (await history(resident)).body.items[0];
    expect(item.rating).toEqual({ given: null, received: null });
  });

  test('nobody else can see it', async () => {
    await completedJob();
    const stranger = await signup('resident');

    expect((await history(stranger)).body.items).toHaveLength(0);
  });

  test('pages are newest first, with a cursor for the next page', async () => {
    const resident = await signup('resident');
    const collector = await signup('collector');
    for (let day = 1; day <= 3; day += 1) {
      const doc = await PickupRequest.create({
        resident: resident.id,
        collector: collector.id,
        loadSize: 'full',
        location: { type: 'Point', coordinates: [-1.755, 4.885] },
        offeredPrice: 2000,
        agreedPrice: 2000,
        status: 'completed',
      });
      // Space the pickups a day apart
      await PickupRequest.collection.updateOne(
        { _id: doc._id },
        { $set: { createdAt: new Date(Date.UTC(2026, 10, day)) } }
      );
    }

    const first = (await history(resident, '?limit=2')).body;
    expect(first.items).toHaveLength(2);
    expect(first.items[0].createdAt).toBe('2026-11-03T00:00:00.000Z');
    expect(first.items[1].createdAt).toBe('2026-11-02T00:00:00.000Z');
    expect(first.nextBefore).not.toBeNull();

    const second = (await history(resident, `?limit=2&before=${first.nextBefore}`)).body;
    expect(second.items).toHaveLength(1);
    expect(second.items[0].createdAt).toBe('2026-11-01T00:00:00.000Z');
    expect(second.nextBefore).toBeNull();
  });

  test('a bad cursor or page size is refused', async () => {
    const resident = await signup('resident');

    expect((await history(resident, '?limit=0')).status).toBe(400);
    expect((await history(resident, '?limit=500')).status).toBe(400);
    expect((await history(resident, '?before=not-a-date')).status).toBe(400);
  });

  test('it needs a login', async () => {
    const res = await request(app).get('/history');
    expect(res.status).toBe(401);
  });
});
