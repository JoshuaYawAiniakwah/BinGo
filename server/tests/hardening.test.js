const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const { createApp } = require('../src/app');
const { signup } = require('./helpers');

const goodUser = {
  name: 'Ama Mensah',
  phone: '0241234567',
  password: 'password123',
  role: 'resident',
};

describe('security headers', () => {
  test('responses carry hardening headers and do not reveal the framework', async () => {
    const res = await request(app).get('/health');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
  });
});

describe('request handling', () => {
  test('an unknown route answers with JSON, not an HTML error page', async () => {
    const res = await request(app).get('/no-such-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  test('malformed JSON is a clean 400', async () => {
    const res = await request(app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"phone":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid JSON' });
  });

  test('an oversized body is refused', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ phone: '0241234567', password: 'x'.repeat(20000) });

    expect(res.status).toBe(413);
  });
});

describe('credentials', () => {
  test('passwords longer than 72 characters are refused at signup', async () => {
    const res = await request(app)
      .post('/auth/signup')
      .send({ ...goodUser, password: 'a'.repeat(73) });

    expect(res.status).toBe(400);
  });

  test('an unknown phone number and a wrong password look identical', async () => {
    await request(app).post('/auth/signup').send(goodUser);

    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ phone: goodUser.phone, password: 'wrong-password' });
    const unknownPhone = await request(app)
      .post('/auth/login')
      .send({ phone: '0209999999', password: 'wrong-password' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownPhone.status).toBe(401);
    expect(unknownPhone.body).toEqual(wrongPassword.body);
  });

  test('a token signed with a different algorithm is rejected', async () => {
    const user = await signup('resident');
    const forged = jwt.sign({ id: user.id, role: 'resident' }, process.env.JWT_SECRET, {
      algorithm: 'HS512',
    });

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });
});

describe('rate limiting', () => {
  const strict = (overrides) =>
    createApp({ rateLimits: { global: 1000, login: 1000, signup: 1000, ...overrides } });

  test('repeated failed logins from one address are stopped', async () => {
    const limited = strict({ login: 3 });
    const attempt = () =>
      request(limited).post('/auth/login').send({ phone: '0241234567', password: 'wrong-password' });

    for (let i = 0; i < 3; i += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const blocked = await attempt();

    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/too many requests/i);
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  test('successful logins do not count against the limit', async () => {
    const limited = strict({ login: 2 });
    await request(limited).post('/auth/signup').send(goodUser);

    for (let i = 0; i < 5; i += 1) {
      const res = await request(limited)
        .post('/auth/login')
        .send({ phone: goodUser.phone, password: goodUser.password });
      expect(res.status).toBe(200);
    }
  });

  test('signups are limited', async () => {
    const limited = strict({ signup: 2 });
    const attempt = (n) =>
      request(limited)
        .post('/auth/signup')
        .send({ ...goodUser, phone: `024555000${n}` });

    expect((await attempt(1)).status).toBe(201);
    expect((await attempt(2)).status).toBe(201);
    expect((await attempt(3)).status).toBe(429);
  });

  test('there is an overall limit too', async () => {
    const limited = strict({ global: 3 });

    for (let i = 0; i < 3; i += 1) {
      expect((await request(limited).get('/health')).status).toBe(200);
    }
    expect((await request(limited).get('/health')).status).toBe(429);
  });

  test('behind a trusted proxy, each client address is counted separately', async () => {
    const previous = process.env.TRUST_PROXY;
    process.env.TRUST_PROXY = '1';
    const limited = strict({ login: 2 });
    if (previous === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = previous;

    const attempt = (address) =>
      request(limited)
        .post('/auth/login')
        .set('X-Forwarded-For', address)
        .send({ phone: '0241234567', password: 'wrong-password' });

    await attempt('203.0.113.1');
    await attempt('203.0.113.1');
    expect((await attempt('203.0.113.1')).status).toBe(429);
    // A different client is not affected by the first one's failures
    expect((await attempt('203.0.113.2')).status).toBe(401);
  });
});

describe('CORS', () => {
  test('only listed websites may call the API from a browser', async () => {
    const restricted = createApp({ corsOrigins: ['https://app.example.com'] });

    const allowed = await request(restricted)
      .get('/health')
      .set('Origin', 'https://app.example.com');
    const stranger = await request(restricted)
      .get('/health')
      .set('Origin', 'https://evil.example.net');

    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example.com');
    expect(stranger.headers['access-control-allow-origin']).toBeUndefined();
  });
});
