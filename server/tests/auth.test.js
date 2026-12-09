const request = require('supertest');
const app = require('../src/app');

describe('Auth', () => {
  it('registers a new user and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Organizer',
      email: 'alice@example.com',
      password: 'secret123',
      role: 'organizer',
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.role).toBe('organizer');
  });

  it('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'secret123',
    });
    const res = await request(app).post('/api/auth/register').send({
      name: 'Bob Again',
      email: 'bob@example.com',
      password: 'secret123',
    });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Carol',
      email: 'carol@example.com',
      password: 'secret123',
    });

    const good = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'secret123',
    });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeDefined();

    const bad = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'wrongpass',
    });
    expect(bad.status).toBe(401);
  });

  it('returns the current user from /me with a valid token', async () => {
    const register = await request(app).post('/api/auth/register').send({
      name: 'Dana',
      email: 'dana@example.com',
      password: 'secret123',
    });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${register.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('dana@example.com');
  });
});
