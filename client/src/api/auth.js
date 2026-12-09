import client from './client';

export const register = (payload) => client.post('/auth/register', payload).then((r) => r.data);
export const login = (payload) => client.post('/auth/login', payload).then((r) => r.data);
export const fetchMe = () => client.get('/auth/me').then((r) => r.data);
export const fetchProfileStats = () => client.get('/auth/me/stats').then((r) => r.data);
export const updateProfile = (payload) => client.patch('/auth/me', payload).then((r) => r.data);
export const changePassword = (payload) => client.patch('/auth/me/password', payload).then((r) => r.data);
export const updatePreferences = (emailPreferences) =>
  client.patch('/auth/me/preferences', { emailPreferences }).then((r) => r.data);
export const deactivateAccount = (password) => client.delete('/auth/me', { data: { password } }).then((r) => r.data);
export const uploadAvatar = (avatar) => client.put('/auth/me/avatar', { avatar }).then((r) => r.data);
export const removeAvatar = () => client.delete('/auth/me/avatar').then((r) => r.data);
