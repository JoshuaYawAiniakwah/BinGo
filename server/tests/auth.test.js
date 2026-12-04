const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const { signup } = require('./helpers');

const validUser = {
  name: 'Ama Mensah',
  phone: '0241234567',
  password: 'password123',
  role: 'resident',
};

describe('auth', () => {
  test('signup stores a hash, never the password', async () => {
    const res = await request(app).post('/auth/signup').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.phone).toBe('+233241234567');

    const stored = await User.findOne({ phone: '+233241234567' });
    expect(stored.passwordHash).not.toBe('password123');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  test('the same number written two ways counts as a duplicate', async () => {
    await request(app).post('/auth/signup').send(validUser);
    const res = await request(app)
      .post('/auth/signup')
      .send({ ...validUser, phone: '+233241234567' });

    expect(res.status).toBe(409);
  });

  test('an invalid phone number is rejected', async () => {
    const res = await request(app)
      .post('/auth/signup')
      .send({ ...validUser, phone: '123' });

    expect(res.status).toBe(400);
  });

  test('login fails with a wrong password', async () => {
    await request(app).post('/auth/signup').send(validUser);
    const res = await request(app)
      .post('/auth/login')
      .send({ phone: validUser.phone, password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  test('protected routes need a token', async () => {
    const res = await request(app).get('/auth/me');
    expect(res.status).toBe(401);
  });

  test('a resident cannot use collector routes', async () => {
    const resident = await signup('resident');
    const res = await request(app)
      .patch('/collectors/me/status')
      .set(resident.auth)
      .send({ isOnline: false });

    expect(res.status).toBe(403);
  });

  test('a collector cannot go online without a location', async () => {
    const collector = await signup('collector');
    await request(app).put('/collectors/me/profile').set(collector.auth).send({});
    const res = await request(app)
      .patch('/collectors/me/status')
      .set(collector.auth)
      .send({ isOnline: true });

    expect(res.status).toBe(400);
  });
});
