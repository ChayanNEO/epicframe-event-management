const request = require('supertest');
const app = require('../src/app');

async function createOrganizer() {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Organizer One',
    email: 'organizer1@example.com',
    password: 'secret123',
    role: 'organizer',
  });
  return res.body.token;
}

async function createAttendee() {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Attendee One',
    email: 'attendee1@example.com',
    password: 'secret123',
  });
  return res.body.token;
}

async function createPublishedEvent(organizerToken) {
  const create = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${organizerToken}`)
    .send({
      title: 'Tech Conference 2026',
      description: 'A conference about tech',
      category: 'hybrid',
      date: '2026-05-01',
      time: '10:00',
      venue: 'Main Hall',
      ticketTypes: [{ name: 'General', price: 100, quantity: 2 }],
    });
  const eventId = create.body._id;
  await request(app)
    .patch(`/api/events/${eventId}/publish`)
    .set('Authorization', `Bearer ${organizerToken}`);
  return eventId;
}

describe('Events + Registration', () => {
  it('organizer can create, publish, and the event becomes publicly listed', async () => {
    const organizerToken = await createOrganizer();
    const eventId = await createPublishedEvent(organizerToken);

    const list = await request(app).get('/api/events');
    expect(list.status).toBe(200);
    expect(list.body.some((e) => e._id === eventId)).toBe(true);
  });

  it('attendee token cannot create an event (403)', async () => {
    const attendeeToken = await createAttendee();
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({
        title: 'Not allowed',
        description: 'desc',
        date: '2026-05-01',
        time: '10:00',
        venue: 'Hall',
      });
    expect(res.status).toBe(403);
  });

  it('attendee can register for a published event and receives a QR code', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);

    const res = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });

    expect(res.status).toBe(201);
    expect(res.body.qrCode).toMatch(/^data:image\/png;base64/);
    expect(res.body.totalPrice).toBe(100);
  });

  it('rejects registration once ticket quantity is exhausted', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);

    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 2 });

    const res = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });

    expect(res.status).toBe(409);
  });

  it("lists the attendee's own registrations", async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);

    await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });

    const res = await request(app)
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${attendeeToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].event._id).toBe(eventId);
  });
});
