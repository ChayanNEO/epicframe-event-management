import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { login as loginApi, register as registerApi, fetchMe } from '../api/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Login and signup only ever appear as pop-ups: any component can open one from here.
  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'signup'
  const openAuth = useCallback((mode = 'login') => setAuthModal(mode), []);
  const closeAuth = useCallback(() => setAuthModal(null), []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    fetchMe()
      .then(({ user }) => setUser(user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { token, user } = await loginApi({ email, password });
    localStorage.setItem('token', token);
    setUser(user);
    return user;
  };

  const register = async (payload) => {
    const { token, user } = await registerApi(payload);
    localStorage.setItem('token', token);
    setUser(user);
    return user;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, authModal, openAuth, closeAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
