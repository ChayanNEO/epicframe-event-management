const request = require('supertest');
const app = require('../src/app');

async function signUp(email = 'dana@example.com', password = 'secret123') {
  const res = await request(app).post('/api/auth/register').send({ name: 'Dana', email, password });
  return { token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` } };
}

describe('Account settings', () => {
  it('updates the name, and needs the current password to change the email', async () => {
    const { auth } = await signUp();

    const renamed = await request(app).patch('/api/auth/me').set(auth).send({ name: 'Dana Scully' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.user.name).toBe('Dana Scully');

    const noPw = await request(app).patch('/api/auth/me').set(auth).send({ email: 'new@example.com' });
    expect(noPw.status).toBe(401);

    const withPw = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: 'new@example.com', currentPassword: 'secret123' });
    expect(withPw.status).toBe(200);
    expect(withPw.body.user.email).toBe('new@example.com');
  });

  it('refuses an email that another account uses', async () => {
    await signUp('taken@example.com');
    const { auth } = await signUp('me@example.com');
    const res = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: 'taken@example.com', currentPassword: 'secret123' });
    expect(res.status).toBe(409);
  });

  it('changes the password only with the right current password', async () => {
    const { auth } = await signUp();

    const wrong = await request(app).patch('/api/auth/me/password').set(auth).send({ currentPassword: 'nope', newPassword: 'brandnew123' });
    expect(wrong.status).toBe(401);

    const short = await request(app).patch('/api/auth/me/password').set(auth).send({ currentPassword: 'secret123', newPassword: 'short' });
    expect(short.status).toBe(400);

    const ok = await request(app).patch('/api/auth/me/password').set(auth).send({ currentPassword: 'secret123', newPassword: 'brandnew123' });
    expect(ok.status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({ email: 'dana@example.com', password: 'brandnew123' });
    expect(login.status).toBe(200);
  });

  it('saves email preferences', async () => {
    const { auth } = await signUp();
    const me = await request(app).get('/api/auth/me').set(auth);
    expect(me.body.user.emailPreferences).toEqual({ scheduleChanges: true, announcements: true, support: true });

    const res = await request(app)
      .patch('/api/auth/me/preferences')
      .set(auth)
      .send({ emailPreferences: { announcements: false } });
    expect(res.status).toBe(200);
    expect(res.body.user.emailPreferences).toEqual({ scheduleChanges: true, announcements: false, support: true });
  });

  it('deactivates the account with the password, after which login is refused', async () => {
    const { auth } = await signUp();

    const wrong = await request(app).delete('/api/auth/me').set(auth).send({ password: 'nope' });
    expect(wrong.status).toBe(401);

    const ok = await request(app).delete('/api/auth/me').set(auth).send({ password: 'secret123' });
    expect(ok.status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({ email: 'dana@example.com', password: 'secret123' });
    expect(login.status).toBe(403);
  });
});

describe('Profile photo', () => {
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  it('adds and removes a profile photo', async () => {
    const { auth } = await signUp();

    const added = await request(app).put('/api/auth/me/avatar').set(auth).send({ avatar: tinyPng });
    expect(added.status).toBe(200);
    expect(added.body.user.avatar).toBe(tinyPng);

    const me = await request(app).get('/api/auth/me').set(auth);
    expect(me.body.user.avatar).toBe(tinyPng);

    const removed = await request(app).delete('/api/auth/me/avatar').set(auth);
    expect(removed.status).toBe(200);
    expect(removed.body.user.avatar).toBe('');
  });

  it('rejects things that are not images', async () => {
    const { auth } = await signUp();
    const res = await request(app).put('/api/auth/me/avatar').set(auth).send({ avatar: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
    const svg = await request(app).put('/api/auth/me/avatar').set(auth).send({ avatar: 'data:image/svg+xml;base64,PHN2Zz4=' });
    expect(svg.status).toBe(400);
  });
});

describe('Admin stats', () => {
  it('includes the platform event pipeline', async () => {
    const User = require('../src/models/User');
    const { token } = await signUp('boss@example.com');
    await User.updateOne({ email: 'boss@example.com' }, { role: 'admin' });
    const res = await request(app).get('/api/admin/stats').set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ publishedEvents: 0, draftEvents: 0, upcomingEventCount: 0, upcomingEvents: [] });
  });
});
