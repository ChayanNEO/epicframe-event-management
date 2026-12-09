import client from './client';

export const listSupportTickets = (params) => client.get('/support', { params }).then((r) => r.data);
export const getSupportTicket = (id) => client.get(`/support/${id}`).then((r) => r.data);
export const createSupportTicket = (payload) => client.post('/support', payload).then((r) => r.data);
export const replyToSupportTicket = (id, message) =>
  client.post(`/support/${id}/messages`, { message }).then((r) => r.data);
export const setSupportTicketStatus = (id, status) =>
  client.patch(`/support/${id}/status`, { status }).then((r) => r.data);

export const SUPPORT_CATEGORIES = [
  { value: 'general', label: 'General question' },
  { value: 'tickets', label: 'Tickets & registration' },
  { value: 'payment', label: 'Payment & refunds' },
  { value: 'venue', label: 'Venue & timing' },
  { value: 'technical', label: 'Technical problem' },
  { value: 'other', label: 'Something else' },
];

export const supportCategoryLabel = (value) =>
  SUPPORT_CATEGORIES.find((c) => c.value === value)?.label || value;
