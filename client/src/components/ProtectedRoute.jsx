import { Navigate } from 'react-router-dom';
import AuthGate from './AuthGate.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from './Loader.jsx';

export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return <Loader />;
  // Signed out: back to the homepage with the login pop-up open.
  if (!user) return <AuthGate mode="login" />;
  if (role && user.role !== role) return <Navigate to="/" replace />;

  return children;
}
