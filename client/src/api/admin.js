import client from './client';

export const getAdminStats = () => client.get('/admin/stats').then((r) => r.data);
export const listUsers = () => client.get('/admin/users').then((r) => r.data);
export const createUser = (payload) => client.post('/admin/users', payload).then((r) => r.data);
export const deleteUser = (id) => client.delete(`/admin/users/${id}`).then((r) => r.data);
export const updateUserRole = (id, role) => client.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data);
export const updateUserStatus = (id, isActive) =>
  client.patch(`/admin/users/${id}/status`, { isActive }).then((r) => r.data);
