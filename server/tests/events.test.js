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

  it('register creates an unpaid order; paying issues the ticket and a verifiable QR', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);

    const order = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });
    expect(order.status).toBe(201);
    expect(order.body.status).toBe('pending');
    expect(order.body.qrCode).toBe('');
    expect(order.body.totalPrice).toBe(100);

    // Unpaid orders are not tickets.
    const before = await request(app).get('/api/registrations/me').set('Authorization', `Bearer ${attendeeToken}`);
    expect(before.body).toHaveLength(0);

    const paid = await request(app)
      .post(`/api/registrations/${order.body._id}/pay`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .set('Origin', 'https://tickets.example.com')
      .send({ method: 'card', card: { number: '4242 4242 4242 4242', expiry: '12/39', cvv: '123', name: 'A One' } });
    expect(paid.status).toBe(200);
    expect(paid.body.status).toBe('confirmed');
    expect(paid.body.qrCode).toMatch(/^data:image\/png;base64/);
    expect(paid.body.payment.display).toBe('Visa •••• 4242');
    expect(JSON.stringify(paid.body)).not.toContain('4242424242424242');
    expect(paid.body.ticketCode).toMatch(/^EF-[0-9A-F]{4}-[0-9A-F]{4}$/);

    // Paying twice is refused.
    const again = await request(app)
      .post(`/api/registrations/${order.body._id}/pay`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ method: 'upi', upiId: 'a@okaxis' });
    expect(again.status).toBe(409);
  });

  it('declines test cards and bad input without issuing a ticket', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);
    const order = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });
    const pay = (body) =>
      request(app).post(`/api/registrations/${order.body._id}/pay`).set('Authorization', `Bearer ${attendeeToken}`).send(body);

    expect((await pay({ method: 'card', card: { number: '4000 0000 0000 0002', expiry: '12/39', cvv: '123', name: 'A' } })).status).toBe(402);
    expect((await pay({ method: 'card', card: { number: '1234 5678 9012 3456', expiry: '12/39', cvv: '123', name: 'A' } })).status).toBe(400);
    expect((await pay({ method: 'card', card: { number: '4242424242424242', expiry: '01/20', cvv: '123', name: 'A' } })).status).toBe(400);
    expect((await pay({ method: 'upi', upiId: 'fail@upi' })).status).toBe(402);
    expect((await pay({ method: 'netbanking', bank: 'Nope Bank' })).status).toBe(400);
    expect((await pay({ method: 'netbanking', bank: 'HDFC Bank' })).status).toBe(200);
  });

  it('unpaid orders hold seats, and cancelling frees them', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const otherToken = (
      await request(app).post('/api/auth/register').send({ name: 'B', email: 'b@example.com', password: 'secret123' })
    ).body.token;
    const eventId = await createPublishedEvent(organizerToken); // 2 General seats

    const order = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 2 });

    const blocked = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ticketType: 'General', quantity: 1 });
    expect(blocked.status).toBe(409);

    await request(app).delete(`/api/registrations/${order.body._id}`).set('Authorization', `Bearer ${attendeeToken}`);
    const ok = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ticketType: 'General', quantity: 1 });
    expect(ok.status).toBe(201);
  });

  it('QR verification shows ticket details only with a valid signature', async () => {
    const { ticketSignature } = require('../src/utils/ticketQr');
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);
    const order = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 2 });
    const id = order.body._id;

    // Not verifiable before payment.
    expect((await request(app).get(`/api/tickets/verify/${id}?sig=${ticketSignature(id)}`)).status).toBe(404);

    await request(app)
      .post(`/api/registrations/${id}/pay`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ method: 'upi', upiId: 'attendee@okaxis' });

    const good = await request(app).get(`/api/tickets/verify/${id}?sig=${ticketSignature(id)}`);
    expect(good.status).toBe(200);
    expect(good.body).toMatchObject({
      valid: true,
      quantity: 2,
      ticketType: 'General',
      attendeeName: 'Attendee One',
      event: { title: 'Tech Conference 2026', time: '10:00', venue: 'Main Hall' },
    });

    expect((await request(app).get(`/api/tickets/verify/${id}?sig=${'0'.repeat(24)}`)).status).toBe(404);
    expect((await request(app).get(`/api/tickets/verify/${id}`)).status).toBe(404);
  });

  it("lists the attendee's own paid tickets", async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken);

    const order = await request(app)
      .post(`/api/events/${eventId}/register`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ ticketType: 'General', quantity: 1 });
    await request(app)
      .post(`/api/registrations/${order.body._id}/pay`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ method: 'netbanking', bank: 'SBI' });

    const res = await request(app)
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${attendeeToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].event._id).toBe(eventId);
  });

  it('cancelling a paid ticket refunds 95%, frees the seats and voids the QR', async () => {
    const { ticketSignature } = require('../src/utils/ticketQr');
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const eventId = await createPublishedEvent(organizerToken); // General: ₹100, 2 seats
    // createPublishedEvent uses a 2026-05-01 date; move it into the future so it can be cancelled.
    await request(app).put(`/api/events/${eventId}`).set('Authorization', `Bearer ${organizerToken}`).send({ date: '2031-01-01' });
    const auth = { Authorization: `Bearer ${attendeeToken}` };

    const order = await request(app).post(`/api/events/${eventId}/register`).set(auth).send({ ticketType: 'General', quantity: 2 });
    const id = order.body._id;
    await request(app)
      .post(`/api/registrations/${id}/pay`)
      .set(auth)
      .send({ method: 'card', card: { number: '4242424242424242', expiry: '12/39', cvv: '123', name: 'A' } });

    const quote = await request(app).get(`/api/registrations/${id}/refund-quote`).set(auth);
    expect(quote.body).toMatchObject({ paidAmount: 200, feePercent: 5, fee: 10, amount: 190, destination: 'Visa •••• 4242' });

    const cancelled = await request(app).post(`/api/registrations/${id}/cancel`).set(auth);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');
    expect(cancelled.body.refund).toMatchObject({ paidAmount: 200, fee: 10, amount: 190, destination: 'Visa •••• 4242' });
    expect(cancelled.body.refund.refundId).toMatch(/^rfnd_/);

    // Seats are back on sale.
    const event = await request(app).get(`/api/events/${eventId}`);
    expect(event.body.ticketTypes[0].sold).toBe(0);

    // The QR now reports a cancelled ticket, and it can't be cancelled twice.
    const verify = await request(app).get(`/api/tickets/verify/${id}?sig=${ticketSignature(id)}`);
    expect(verify.body).toMatchObject({ valid: false, status: 'cancelled' });
    expect((await request(app).post(`/api/registrations/${id}/cancel`).set(auth)).status).toBe(409);

    // Another attendee can't cancel someone else's ticket.
    const other = (await request(app).post('/api/auth/register').send({ name: 'C', email: 'c@example.com', password: 'secret123' })).body.token;
    expect((await request(app).post(`/api/registrations/${id}/cancel`).set('Authorization', `Bearer ${other}`)).status).toBe(404);
  });

  it('rounds the 5% fee to the paisa and refuses cancelling past events', async () => {
    const organizerToken = await createOrganizer();
    const attendeeToken = await createAttendee();
    const auth = { Authorization: `Bearer ${attendeeToken}` };
    const create = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ title: 'Odd', description: 'd', date: '2031-02-02', time: '10:00', venue: 'V', ticketTypes: [{ name: 'X', price: 333, quantity: 5 }] });
    await request(app).patch(`/api/events/${create.body._id}/publish`).set('Authorization', `Bearer ${organizerToken}`);
    const order = await request(app).post(`/api/events/${create.body._id}/register`).set(auth).send({ ticketType: 'X', quantity: 1 });
    await request(app).post(`/api/registrations/${order.body._id}/pay`).set(auth).send({ method: 'upi', upiId: 'asha@okaxis' });
    const quote = await request(app).get(`/api/registrations/${order.body._id}/refund-quote`).set(auth);
    expect(quote.body).toMatchObject({ paidAmount: 333, fee: 16.65, amount: 316.35 });

    // Event moved into the past → no cancelling.
    await request(app).put(`/api/events/${create.body._id}`).set('Authorization', `Bearer ${organizerToken}`).send({ date: '2020-01-01' });
    expect((await request(app).post(`/api/registrations/${order.body._id}/cancel`).set(auth)).status).toBe(409);
  });
});
