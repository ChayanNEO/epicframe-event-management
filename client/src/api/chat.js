import client, { API_BASE } from './client';

// Live chat widget API. Each conversation is reached with a token issued when it starts.
const chatHeaders = (chat) => ({ headers: { 'X-Chat-Token': chat.token } });

export const startChat = () => client.post('/chat/sessions').then((r) => r.data);
export const fetchChat = (chat, after) =>
  client.get(`/chat/sessions/${chat.id}`, { ...chatHeaders(chat), params: after ? { after } : {} }).then((r) => r.data);
export const requestHuman = (chat, payload) =>
  client.post(`/chat/sessions/${chat.id}/handoff`, payload, chatHeaders(chat)).then((r) => r.data);

/**
 * Sends a message. In AI mode the reply streams back as server-sent events, delivered to
 * `onEvent(type, data)`. In human mode the server answers with JSON, returned as-is.
 */
export async function sendChatMessage(chat, text, onEvent, signal) {
  const headers = { 'Content-Type': 'application/json', 'X-Chat-Token': chat.token };
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/chat/sessions/${chat.id}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
    signal,
  });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !type.includes('text/event-stream')) {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body.message || (res.status === 429 ? 'You’re sending messages too quickly. Please wait a moment.' : 'Message failed'));
      err.status = res.status;
      throw err;
    }
    return body;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let split;
    while ((split = buffer.indexOf('\n\n')) !== -1) {
      const chunk = buffer.slice(0, split);
      buffer = buffer.slice(split + 2);
      const event = /^event: (.*)$/m.exec(chunk)?.[1];
      const data = /^data: (.*)$/m.exec(chunk)?.[1];
      if (event) onEvent(event, data ? JSON.parse(data) : null);
    }
  }
  return null;
}

// Admin side
export const adminListChats = (status) => client.get('/chat/admin/sessions', { params: { status } }).then((r) => r.data);
export const adminGetChat = (id) => client.get(`/chat/admin/sessions/${id}`).then((r) => r.data);
export const adminReplyChat = (id, text) => client.post(`/chat/admin/sessions/${id}/reply`, { text }).then((r) => r.data);
export const adminResolveChat = (id) => client.post(`/chat/admin/sessions/${id}/resolve`).then((r) => r.data);
