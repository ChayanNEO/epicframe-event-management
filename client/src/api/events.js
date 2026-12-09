import client from './client';

export const listEvents = (params) => client.get('/events', { params }).then((r) => r.data);
export const listMyEvents = () => client.get('/events/mine').then((r) => r.data);
export const getEvent = (id) => client.get(`/events/${id}`).then((r) => r.data);
export const createEvent = (formData) =>
  client.post('/events', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
export const updateEvent = (id, formData) =>
  client.put(`/events/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
export const deleteEvent = (id) => client.delete(`/events/${id}`).then((r) => r.data);
export const togglePublish = (id) => client.patch(`/events/${id}/publish`).then((r) => r.data);

export const registerForEvent = (id, payload) =>
  client.post(`/events/${id}/register`, payload).then((r) => r.data);
export const eventRegistrations = (id) => client.get(`/events/${id}/registrations`).then((r) => r.data);
export const myRegistrations = () => client.get('/registrations/me').then((r) => r.data);
export const payForOrder = (orderId, payment) =>
  client.post(`/registrations/${orderId}/pay`, payment).then((r) => r.data);
export const getRefundQuote = (ticketId) => client.get(`/registrations/${ticketId}/refund-quote`).then((r) => r.data);
export const cancelTicket = (ticketId) => client.post(`/registrations/${ticketId}/cancel`).then((r) => r.data);
export const cancelOrder = (orderId) => client.delete(`/registrations/${orderId}`).then((r) => r.data);
export const verifyTicket = (id, sig) =>
  client.get(`/tickets/verify/${id}`, { params: { sig } }).then((r) => r.data);

export const addAgendaItem = (eventId, payload) =>
  client.post(`/events/${eventId}/agenda`, payload).then((r) => r.data);
export const updateAgendaItem = (eventId, itemId, payload) =>
  client.put(`/events/${eventId}/agenda/${itemId}`, payload).then((r) => r.data);
export const deleteAgendaItem = (eventId, itemId) =>
  client.delete(`/events/${eventId}/agenda/${itemId}`).then((r) => r.data);

export const listSponsors = (eventId) => client.get(`/events/${eventId}/sponsors`).then((r) => r.data);
export const applySponsor = (eventId, payload) =>
  client.post(`/events/${eventId}/sponsors`, payload).then((r) => r.data);
export const updateSponsorStatus = (eventId, sponsorId, status) =>
  client.patch(`/events/${eventId}/sponsors/${sponsorId}`, { status }).then((r) => r.data);

export const listExhibitors = (eventId) => client.get(`/events/${eventId}/exhibitors`).then((r) => r.data);
export const applyExhibitor = (eventId, payload) =>
  client.post(`/events/${eventId}/exhibitors`, payload).then((r) => r.data);
export const updateExhibitorStatus = (eventId, exhibitorId, payload) =>
  client.patch(`/events/${eventId}/exhibitors/${exhibitorId}`, payload).then((r) => r.data);

export const listAnnouncements = (eventId) => client.get(`/events/${eventId}/announcements`).then((r) => r.data);
export const postAnnouncement = (eventId, message) =>
  client.post(`/events/${eventId}/announcements`, { message }).then((r) => r.data);

export const eventAnalytics = (eventId) => client.get(`/analytics/${eventId}`).then((r) => r.data);

export const listNotifications = () => client.get('/notifications').then((r) => r.data);
export const markNotificationRead = (id) => client.patch(`/notifications/${id}/read`).then((r) => r.data);
export const markAllNotificationsRead = () => client.patch('/notifications/read-all').then((r) => r.data);
