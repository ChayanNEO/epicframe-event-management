const crypto = require('crypto');
const mongoose = require('mongoose');
const Anthropic = require('@anthropic-ai/sdk');
const ChatSession = require('../models/ChatSession');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { runAssistantTurn, escalateSession } = require('../services/chatAssistant');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_AI_TURNS = 40; // per conversation; then the visitor starts a new chat
const GREETING =
  "Hi! I'm NEO, EpicFrame's assistant. I can help you find events, explain tickets, payments and refunds, or connect you with our team. What can I do for you?";

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// Visitor-facing view of a session.
function publicSession(session, { after } = {}) {
  const since = after ? new Date(after) : null;
  const transcript = session.transcript
    .filter((m) => !since || Number.isNaN(since.getTime()) || m.createdAt > since)
    .slice(-100)
    .map((m) => ({ id: m._id, role: m.role, text: m.text, authorName: m.authorName || undefined, createdAt: m.createdAt }));
  return {
    id: session._id,
    mode: session.mode,
    reference: session.escalation?.reference,
    escalatedAt: session.escalation?.escalatedAt,
    resolvedAt: session.escalation?.resolvedAt,
    transcript,
  };
}

// Sessions are reached with the token the visitor's browser received when the chat started.
async function loadOwnSession(req, res) {
  const { id } = req.params;
  const token = req.get('x-chat-token');
  if (!mongoose.isValidObjectId(id) || !token) {
    res.status(404).json({ message: 'Chat not found' });
    return null;
  }
  const session = await ChatSession.findOne({ _id: id, tokenHash: hashToken(token) });
  if (!session) res.status(404).json({ message: 'Chat not found' });
  return session;
}

// POST /api/chat/sessions - start a conversation
const createSession = asyncHandler(async (req, res) => {
  const token = crypto.randomBytes(24).toString('hex');
  const session = await ChatSession.create({
    tokenHash: hashToken(token),
    user: req.user?._id,
    contactEmail: req.user?.email || '',
    transcript: [{ role: 'assistant', text: GREETING }],
  });
  res.status(201).json({ token, session: publicSession(session) });
});

// GET /api/chat/sessions/:id?after=<iso> - poll for new messages (admin replies)
const getSession = asyncHandler(async (req, res) => {
  const session = await loadOwnSession(req, res);
  if (!session) return;
  // A visitor who logs in mid-chat gets linked to their account.
  if (req.user && !session.user) {
    session.user = req.user._id;
    await session.save();
  }
  res.json(publicSession(session, { after: req.query.after }));
});

// Messages exchanged with an admin since the AI last spoke, so it can pick up the thread.
function humanCatchUp(session) {
  const since = session.aiSyncedAt || new Date(0);
  const missed = session.transcript.filter((m) => m.via === 'human' && m.createdAt > since && m.role !== 'system');
  if (!missed.length) return '';
  const lines = missed.map((m) => `${m.role === 'admin' ? `Admin${m.authorName ? ` (${m.authorName})` : ''}` : 'Visitor'}: ${m.text}`);
  return `[Context, not from the visitor: while handed off, the visitor talked with the EpicFrame admin team. That conversation has been resolved and you are back. Transcript:\n${lines.join('\n')}]\n\n`;
}

function sse(res) {
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  return (type, data) => {
    if (!res.writableEnded) res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };
}

// POST /api/chat/sessions/:id/messages {text}
// AI mode: streams the reply as server-sent events. Human mode: stores the message for the admin.
const sendMessage = asyncHandler(async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ message: 'Message is empty' });
  if (text.length > MAX_MESSAGE_LENGTH) return res.status(400).json({ message: `Messages can be up to ${MAX_MESSAGE_LENGTH} characters` });

  const session = await loadOwnSession(req, res);
  if (!session) return;
  if (req.user && !session.user) session.user = req.user._id;
  session.lastActivityAt = new Date();

  if (session.mode === 'human') {
    session.transcript.push({ role: 'user', text, via: 'human' });
    session.escalation.unreadForAdmin = (session.escalation.unreadForAdmin || 0) + 1;
    await session.save();
    return res.json({ mode: 'human', session: publicSession(session) });
  }

  if (session.aiTurns >= MAX_AI_TURNS) {
    return res.status(409).json({ message: 'This chat has reached its length limit. Start a new chat to keep going.' });
  }

  const userContent = humanCatchUp(session) + text;
  session.transcript.push({ role: 'user', text });
  session.aiSyncedAt = new Date();
  session.aiTurns += 1;

  const emit = sse(res);
  let activeStream = null;
  let clientGone = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientGone = true;
      activeStream?.abort();
    }
  });

  let reply = '';
  try {
    reply = await runAssistantTurn(
      {
        session,
        user: req.user,
        emit,
        onStream: (s) => {
          activeStream = s;
        },
        aborted: () => clientGone,
      },
      userContent
    );
  } catch (err) {
    let message = 'Sorry, I’m having trouble right now. You can try again or talk to a person from our team.';
    if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.OverloadedError) {
      message = 'I’m getting a lot of questions right now — please try again in a moment, or talk to a person from our team.';
    } else if (err instanceof Anthropic.CredentialsError) {
      console.error('Chat assistant is not configured: set ANTHROPIC_API_KEY on the server.');
    } else if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      console.error('Chat assistant credentials rejected:', err.message);
    } else if (err instanceof Anthropic.APIError) {
      console.error(`Chat assistant API error ${err.status}:`, err.message);
    } else if (!clientGone) {
      console.error('Chat assistant failed:', err.message);
    }
    session.aiTurns -= 1;
    emit('error', { message, canEscalate: true });
    reply = '';
  }

  if (reply.trim()) session.transcript.push({ role: 'assistant', text: reply.trim().slice(0, 8000) });
  await session.save();
  emit('done', { session: publicSession(session) });
  res.end();
});

// POST /api/chat/sessions/:id/handoff {email?, note?} - the visitor's "Talk to a human" button
const requestHuman = asyncHandler(async (req, res) => {
  const session = await loadOwnSession(req, res);
  if (!session) return;
  if (session.mode === 'human') return res.json(publicSession(session));

  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!req.user && !session.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Please enter an email address so our team can reply.', needsEmail: true });
  }
  const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  const recentQuestions = session.transcript
    .filter((m) => m.role === 'user')
    .slice(-3)
    .map((m) => m.text.slice(0, 200))
    .join(' | ');
  await escalateSession(session, {
    summary: note || (recentQuestions ? `Visitor asked for a person. Recent messages: ${recentQuestions}` : 'Visitor asked to talk to a person.'),
    category: 'other',
    urgency: 'normal',
    contactEmail: email || undefined,
    source: 'visitor',
    user: req.user,
  });
  session.lastActivityAt = new Date();
  await session.save();
  res.json(publicSession(session));
});

// ---- Admin -----------------------------------------------------------------

function adminView(session, { full = false } = {}) {
  const last = session.transcript[session.transcript.length - 1];
  const base = {
    id: session._id,
    mode: session.mode,
    user: session.user ? { id: session.user._id, name: session.user.name, email: session.user.email, role: session.user.role } : null,
    contactEmail: session.contactEmail,
    escalation: session.escalation,
    lastMessage: last ? { role: last.role, text: last.text.slice(0, 140), createdAt: last.createdAt } : null,
    lastActivityAt: session.lastActivityAt,
    createdAt: session.createdAt,
  };
  if (full) {
    base.transcript = session.transcript.map((m) => ({
      id: m._id,
      role: m.role,
      text: m.text,
      via: m.via,
      authorName: m.authorName || undefined,
      createdAt: m.createdAt,
    }));
  }
  return base;
}

// GET /api/chat/admin/sessions?status=waiting|resolved|all
const adminListSessions = asyncHandler(async (req, res) => {
  const filter = { 'escalation.escalatedAt': { $exists: true } };
  if (req.query.status === 'waiting') filter.mode = 'human';
  if (req.query.status === 'resolved') filter.mode = 'ai';
  const sessions = await ChatSession.find(filter)
    .sort({ mode: -1, lastActivityAt: -1 }) // "human" sorts before "ai": waiting chats first
    .limit(100)
    .select('-apiMessages')
    .populate('user', 'name email role');
  res.json(sessions.map((s) => adminView(s)));
});

async function loadAdminSession(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ message: 'Chat not found' });
    return null;
  }
  const session = await ChatSession.findById(req.params.id).populate('user', 'name email role');
  if (!session) res.status(404).json({ message: 'Chat not found' });
  return session;
}

// GET /api/chat/admin/sessions/:id
const adminGetSession = asyncHandler(async (req, res) => {
  const session = await loadAdminSession(req, res);
  if (!session) return;
  if (session.escalation?.unreadForAdmin) {
    session.escalation.unreadForAdmin = 0;
    await session.save();
  }
  res.json(adminView(session, { full: true }));
});

// POST /api/chat/admin/sessions/:id/reply {text}
const adminReply = asyncHandler(async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ message: 'Reply is empty' });
  if (text.length > MAX_MESSAGE_LENGTH) return res.status(400).json({ message: `Replies can be up to ${MAX_MESSAGE_LENGTH} characters` });
  const session = await loadAdminSession(req, res);
  if (!session) return;
  if (!session.escalation?.escalatedAt) return res.status(409).json({ message: 'This chat was not handed to the team' });

  // Replying to a resolved chat reopens the handoff.
  session.mode = 'human';
  session.escalation.resolvedAt = undefined;
  session.escalation.unreadForAdmin = 0;
  session.transcript.push({ role: 'admin', text, via: 'human', authorName: req.user.name });
  session.lastActivityAt = new Date();
  await session.save();

  if (session.user) {
    await notify({
      userId: session.user._id,
      type: 'chat_reply',
      message: `The EpicFrame team replied to your chat (ref ${session.escalation.reference}). Open the chat bubble to read it.`,
    }).catch(() => {});
  }
  res.json(adminView(session, { full: true }));
});

// POST /api/chat/admin/sessions/:id/resolve - hand the chat back to the AI assistant
const adminResolve = asyncHandler(async (req, res) => {
  const session = await loadAdminSession(req, res);
  if (!session) return;
  if (session.mode === 'human') {
    session.mode = 'ai';
    session.escalation.resolvedAt = new Date();
    session.escalation.unreadForAdmin = 0;
    session.transcript.push({
      role: 'system',
      via: 'human',
      text: 'The EpicFrame team marked this as resolved. You’re chatting with NEO again — ask for a person any time.',
    });
    session.lastActivityAt = new Date();
    await session.save();
  }
  res.json(adminView(session, { full: true }));
});

module.exports = {
  createSession,
  getSession,
  sendMessage,
  requestHuman,
  adminListSessions,
  adminGetSession,
  adminReply,
  adminResolve,
};
