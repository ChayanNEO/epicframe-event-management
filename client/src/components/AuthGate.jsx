import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Sends the visitor to the homepage and opens the login (or signup) pop-up there.
// Used for signed-out visits to protected pages and for old /login and /register links.
export default function AuthGate({ mode = 'login' }) {
  const { openAuth } = useAuth();
  useEffect(() => {
    openAuth(mode);
  }, [openAuth, mode]);
  return <Navigate to="/" replace />;
}
