// The chat API is behind a switch; turn it on for these tests.
process.env.CHAT_ASSISTANT_ENABLED = 'true';
const request = require('supertest');
const Anthropic = require('@anthropic-ai/sdk');
const app = require('../src/app');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');
const ChatSession = require('../src/models/ChatSession');
const { setClientForTesting } = require('../src/services/chatAssistant');

// ---- A scripted stand-in for the Anthropic client ----------------------------
// Each scripted turn is a list of content blocks; text is streamed as deltas.
function fakeClient(turns, calls) {
  return {
    beta: {
      messages: {
        stream(params) {
          calls.push(JSON.parse(JSON.stringify(params)));
          const next = turns.shift();
          if (!next) throw new Error('unexpected extra model call');
          if (next instanceof Error) throw next;
          const { content, stop_reason } = next;
          const events = [];
          content.forEach((block, index) => {
            if (block.type === 'text') {
              events.push({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } });
              events.push({ type: 'content_block_delta', index, delta: { type: 'text_delta', text: block.text } });
            } else {
              events.push({ type: 'content_block_start', index, content_block: { ...block, input: {} } });
            }
          });
          return {
            async *[Symbol.asyncIterator]() {
              yield* events;
            },
            finalMessage: async () => ({ role: 'assistant', content, stop_reason }),
            abort() {},
          };
        },
      },
    },
  };
}

const text = (t) => ({ type: 'text', text: t });
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input });

function parseSse(raw) {
  return raw
    .split('\n\n')
    .filter(Boolean)
    .map((chunk) => {
      const type = /^event: (.*)$/m.exec(chunk)?.[1];
      const data = /^data: (.*)$/m.exec(chunk)?.[1];
      return { type, data: data ? JSON.parse(data) : null };
    });
}

async function signup(name, email, role) {
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'secret123', role });
  return res.body.token;
}

async function publishedEvent() {
  const org = await signup('Org', 'org@example.com', 'organizer');
  const ev = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${org}`)
    .send({ title: 'Neon Nights Rock', description: 'Live bands', category: 'concert', date: '2031-03-01', time: '19:00', venue: 'Arena, Bengaluru', ticketTypes: [{ name: 'General', price: 999, quantity: 50 }] });
  await request(app).patch(`/api/events/${ev.body._id}/publish`).set('Authorization', `Bearer ${org}`);
  return ev.body._id;
}

async function startChat(token) {
  const req = request(app).post('/api/chat/sessions');
  if (token) req.set('Authorization', `Bearer ${token}`);
  const res = await req;
  return { id: res.body.session.id, chatToken: res.body.token, body: res.body };
}

const say = (chat, message, authToken) => {
  const req = request(app).post(`/api/chat/sessions/${chat.id}/messages`).set('X-Chat-Token', chat.chatToken).send({ text: message });
  if (authToken) req.set('Authorization', `Bearer ${authToken}`);
  return req.buffer(true).parse((res, cb) => {
    let data = '';
    res.on('data', (c) => (data += c));
    res.on('end', () => cb(null, data));
  });
};

describe('Live chat assistant', () => {
  let calls;
  beforeEach(() => {
    calls = [];
  });

  it('starts a chat with a greeting and keeps it private to its token', async () => {
    const chat = await startChat();
    expect(chat.body.session.mode).toBe('ai');
    expect(chat.body.session.transcript[0].role).toBe('assistant');
    expect((await request(app).get(`/api/chat/sessions/${chat.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/chat/sessions/${chat.id}`).set('X-Chat-Token', 'wrong')).status).toBe(404);
    expect((await request(app).get(`/api/chat/sessions/${chat.id}`).set('X-Chat-Token', chat.chatToken)).status).toBe(200);
  });

  it('streams a reply that uses the event search tool', async () => {
    const eventId = await publishedEvent();
    setClientForTesting(
      fakeClient(
        [
          { content: [toolUse('t1', 'search_events', { query: 'rock' })], stop_reason: 'tool_use' },
          { content: [text(`Try [Neon Nights Rock](/events/${eventId}) — ₹999.`)], stop_reason: 'end_turn' },
        ],
        calls
      )
    );
    const chat = await startChat();
    const res = await say(chat, 'Any rock concerts?');
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    const events = parseSse(res.body);
    expect(events.find((e) => e.type === 'status').data.text).toBe('Searching events…');
    expect(events.filter((e) => e.type === 'delta').map((e) => e.data.text).join('')).toContain('Neon Nights Rock');
    expect(events.at(-1).type).toBe('done');

    // The tool result sent back to the model holds the real event.
    const toolResult = calls[1].messages.at(-1).content[0];
    expect(toolResult.type).toBe('tool_result');
    expect(JSON.parse(toolResult.content).events[0]).toMatchObject({ id: eventId, title: 'Neon Nights Rock', price: '₹999' });
    // Request shape: Opus 5.5, streaming tools, fallbacks.
    expect(calls[0]).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default', output_config: { effort: 'low' } });
    expect(calls[0].tools.every((t) => t.eager_input_streaming === true)).toBe(true);

    const saved = await ChatSession.findById(chat.id);
    expect(saved.apiMessages).toHaveLength(4); // user, tool_use, tool_result, answer
    expect(saved.transcript.map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
  });

  it('escalates to the admins: asks anonymous visitors for an email first', async () => {
    await signup('Admin', 'admin@example.com', 'attendee');
    await User.updateOne({ email: 'admin@example.com' }, { role: 'admin' });
    setClientForTesting(
      fakeClient(
        [
          { content: [toolUse('t1', 'escalate_to_admin', { summary: 'Paid but no ticket arrived for my booking.', category: 'payment', urgency: 'high' })], stop_reason: 'tool_use' },
          { content: [text('Could you share an email so our team can reply?')], stop_reason: 'end_turn' },
          { content: [toolUse('t2', 'escalate_to_admin', { summary: 'Paid but no ticket arrived for my booking.', category: 'payment', urgency: 'high', contact_email: 'visitor@example.com' })], stop_reason: 'tool_use' },
          { content: [text('Done — a person from our team will reply here.')], stop_reason: 'end_turn' },
        ],
        calls
      )
    );
    const chat = await startChat();
    await say(chat, 'I paid but got no ticket!');
    expect(JSON.parse(calls[1].messages.at(-1).content[0].content).error).toMatch(/not logged in/);
    expect((await ChatSession.findById(chat.id)).mode).toBe('ai');

    const res = await say(chat, 'visitor@example.com');
    const events = parseSse(res.body);
    expect(events.some((e) => e.type === 'escalated')).toBe(true);
    const saved = await ChatSession.findById(chat.id);
    expect(saved.mode).toBe('human');
    expect(saved.contactEmail).toBe('visitor@example.com');
    expect(saved.escalation).toMatchObject({ category: 'payment', urgency: 'high', source: 'ai' });

    const admin = await User.findOne({ email: 'admin@example.com' });
    const note = await Notification.findOne({ user: admin._id, type: 'chat_escalation' });
    expect(note.message).toMatch(/URGENT/);
  });

  it('routes messages to the admin while handed off, then lets the AI catch up', async () => {
    const adminToken = await signup('Asha Admin', 'admin2@example.com', 'attendee');
    await User.updateOne({ email: 'admin2@example.com' }, { role: 'admin' });
    const attendee = await signup('Ravi', 'ravi@example.com');
    const chat = await startChat(attendee);

    // "Talk to a human" button: logged-in visitors need no email.
    const handoff = await request(app).post(`/api/chat/sessions/${chat.id}/handoff`).set('X-Chat-Token', chat.chatToken).set('Authorization', `Bearer ${attendee}`).send({});
    expect(handoff.body.mode).toBe('human');

    // No model call while handed off.
    setClientForTesting(fakeClient([], calls));
    const human = await say(chat, 'My refund has not arrived', attendee);
    expect(JSON.parse(human.body).mode).toBe('human');
    expect(calls).toHaveLength(0);

    // Admin side.
    const nonAdmin = await request(app).get('/api/chat/admin/sessions').set('Authorization', `Bearer ${attendee}`);
    expect(nonAdmin.status).toBe(403);
    const list = await request(app).get('/api/chat/admin/sessions?status=waiting').set('Authorization', `Bearer ${adminToken}`);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].user.name).toBe('Ravi');
    const reply = await request(app).post(`/api/chat/admin/sessions/${chat.id}/reply`).set('Authorization', `Bearer ${adminToken}`).send({ text: 'Refund sent today, allow 3 days.' });
    expect(reply.status).toBe(200);

    // The visitor's poll sees the admin reply.
    const poll = await request(app).get(`/api/chat/sessions/${chat.id}`).set('X-Chat-Token', chat.chatToken);
    expect(poll.body.transcript.at(-1)).toMatchObject({ role: 'admin', text: 'Refund sent today, allow 3 days.', authorName: 'Asha Admin' });

    await request(app).post(`/api/chat/admin/sessions/${chat.id}/resolve`).set('Authorization', `Bearer ${adminToken}`);
    expect((await ChatSession.findById(chat.id)).mode).toBe('ai');

    // Back with the AI: its next turn includes what was said with the admin.
    setClientForTesting(fakeClient([{ content: [text('Glad that is sorted!')], stop_reason: 'end_turn' }], calls));
    await say(chat, 'Thanks!', attendee);
    const sent = calls[0].messages.at(-1).content;
    expect(sent).toContain('Refund sent today, allow 3 days.');
    expect(sent).toContain('My refund has not arrived');
    expect(sent.endsWith('Thanks!')).toBe(true);
  });

  it('asks anonymous visitors for an email on the human button', async () => {
    const chat = await startChat();
    const noEmail = await request(app).post(`/api/chat/sessions/${chat.id}/handoff`).set('X-Chat-Token', chat.chatToken).send({});
    expect(noEmail.status).toBe(400);
    expect(noEmail.body.needsEmail).toBe(true);
    const ok = await request(app).post(`/api/chat/sessions/${chat.id}/handoff`).set('X-Chat-Token', chat.chatToken).send({ email: 'a@b.co' });
    expect(ok.body.mode).toBe('human');
  });

  it('reports API failures as an error event and leaves the history untouched', async () => {
    const apiError = new Anthropic.RateLimitError(429, { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } }, 'slow down', new Headers());
    setClientForTesting(fakeClient([apiError], calls));
    const chat = await startChat();
    const res = await say(chat, 'hello');
    const events = parseSse(res.body);
    expect(events.find((e) => e.type === 'error').data.canEscalate).toBe(true);
    const saved = await ChatSession.findById(chat.id);
    expect(saved.apiMessages).toHaveLength(0);
    expect(saved.aiTurns).toBe(0);
  });

  it('drops a declined (refusal) exchange from the history', async () => {
    setClientForTesting(fakeClient([{ content: [], stop_reason: 'refusal' }], calls));
    const chat = await startChat();
    const res = await say(chat, 'something off-limits');
    expect(parseSse(res.body).filter((e) => e.type === 'delta').map((e) => e.data.text).join('')).toMatch(/can't help/);
    expect((await ChatSession.findById(chat.id)).apiMessages).toHaveLength(0);
  });

  it('works for logged-out visitors, even with an expired login left in the browser', async () => {
    setClientForTesting(
      fakeClient(
        [
          { content: [toolUse('t1', 'get_my_tickets', {})], stop_reason: 'tool_use' },
          { content: [text('Please log in to see your tickets. Anything else I can help with?')], stop_reason: 'end_turn' },
        ],
        calls
      )
    );
    const stale = 'Bearer not-a-valid-token';
    const created = await request(app).post('/api/chat/sessions').set('Authorization', stale);
    expect(created.status).toBe(201);
    const chat = { id: created.body.session.id, chatToken: created.body.token };

    const res = await request(app)
      .post(`/api/chat/sessions/${chat.id}/messages`)
      .set('X-Chat-Token', chat.chatToken)
      .set('Authorization', stale)
      .send({ text: 'Where are my tickets?' })
      .buffer(true)
      .parse((r, cb) => {
        let d = '';
        r.on('data', (c) => (d += c));
        r.on('end', () => cb(null, d));
      });
    expect(res.status).toBe(200);
    const events = parseSse(res.body);
    expect(events.filter((e) => e.type === 'delta').map((e) => e.data.text).join('')).toContain('log in');
    expect(events.at(-1).type).toBe('done');
    // NEO was told the visitor isn't logged in, and the ticket lookup said so politely.
    expect(calls[0].system[1].text).toContain('not logged in');
    expect(JSON.parse(calls[1].messages.at(-1).content[0].content).error).toMatch(/not logged in/);
    expect((await ChatSession.findById(chat.id)).user).toBeUndefined();
  });
});
