const request = require('supertest');
const app = require('../src/app');

async function signup(name, email, role) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'secret123', role });
  return res.body.token;
}

async function createEvent(token) {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Support Test Fest',
      description: 'An event',
      category: 'concert',
      date: '2030-05-01',
      time: '18:00',
      venue: 'Arena',
      ticketTypes: [{ name: 'General', price: 0, quantity: 10 }],
    });
  return res.body._id;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('Support tickets', () => {
  it('runs the attendee ↔ organizer conversation and keeps strangers out', async () => {
    const organizer = await signup('Org', 'org@example.com', 'organizer');
    const attendee = await signup('Att', 'att@example.com');
    const stranger = await signup('Other', 'other@example.com');
    const eventId = await createEvent(organizer);

    // Organizers cannot open tickets; attendees can.
    const denied = await request(app).post('/api/support').set(auth(organizer)).send({ eventId, subject: 'x', message: 'y' });
    expect(denied.status).toBe(403);

    const created = await request(app)
      .post('/api/support')
      .set(auth(attendee))
      .send({ eventId, subject: 'No QR code', category: 'tickets', message: 'My ticket has no QR code.' });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('open');
    const id = created.body._id;

    // Organizer sees it in their inbox, with the message count but not bodies.
    const inbox = await request(app).get('/api/support').set(auth(organizer));
    expect(inbox.body).toHaveLength(1);
    expect(inbox.body[0].messageCount).toBe(1);
    expect(inbox.body[0].attendee.name).toBe('Att');

    // ...and got a notification.
    const notes = await request(app).get('/api/notifications').set(auth(organizer));
    expect(notes.body.some((n) => n.type === 'support_ticket')).toBe(true);

    // Organizer reply flips it to "answered".
    const reply = await request(app).post(`/api/support/${id}/messages`).set(auth(organizer)).send({ message: 'Fixed, please check.' });
    expect(reply.status).toBe(200);
    expect(reply.body.status).toBe('answered');
    expect(reply.body.messages).toHaveLength(2);

    // A stranger can neither read nor reply.
    expect((await request(app).get(`/api/support/${id}`).set(auth(stranger))).status).toBe(404);
    expect((await request(app).post(`/api/support/${id}/messages`).set(auth(stranger)).send({ message: 'hi' })).status).toBe(404);
    expect((await request(app).get('/api/support').set(auth(stranger))).body).toHaveLength(0);

    // Resolve, then an attendee reply reopens it.
    const resolved = await request(app).patch(`/api/support/${id}/status`).set(auth(attendee)).send({ status: 'resolved' });
    expect(resolved.body.status).toBe('resolved');
    const filtered = await request(app).get('/api/support?status=resolved').set(auth(organizer));
    expect(filtered.body).toHaveLength(1);
    const reopened = await request(app).post(`/api/support/${id}/messages`).set(auth(attendee)).send({ message: 'Still broken' });
    expect(reopened.body.status).toBe('open');
  });

  it('returns profile stats for organizers and attendees', async () => {
    const organizer = await signup('Org', 'org2@example.com', 'organizer');
    const attendee = await signup('Att', 'att2@example.com');
    const eventId = await createEvent(organizer);
    await request(app).patch(`/api/events/${eventId}/publish`).set(auth(organizer));
    const order = await request(app).post(`/api/events/${eventId}/register`).set(auth(attendee)).send({ ticketType: 'General', quantity: 1 });
    await request(app).post(`/api/registrations/${order.body._id}/pay`).set(auth(attendee)).send({});
    await request(app).post('/api/support').set(auth(attendee)).send({ eventId, subject: 'Hi', message: 'Question' });

    const org = await request(app).get('/api/auth/me/stats').set(auth(organizer));
    expect(org.body).toEqual({ events: 1, published: 1, registrations: 1, openTickets: 1 });

    const att = await request(app).get('/api/auth/me/stats').set(auth(attendee));
    expect(att.body).toEqual({ registrations: 1, upcoming: 1, openTickets: 1 });

    const me = await request(app).get('/api/auth/me').set(auth(attendee));
    expect(me.body.user.createdAt).toBeTruthy();
  });
});
