import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/auth.css';

const roleHome = (role) => (role === 'organizer' ? '/organizer' : role === 'admin' ? '/admin' : '/dashboard');

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(roleHome(user.role));
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="authpage -mt-20">
      <img src="/auth-bg.jpeg" alt="" className="authpage__img" />
      <form onSubmit={handleSubmit} className="authpage__form">
        <h1 className="authpage__title">Welcome back</h1>

        <div className="authpage__content">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="authpage__input"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="authpage__input"
          />
        </div>

        {error && <p className="authpage__error">{error}</p>}

        <button type="submit" disabled={submitting} className="authpage__button">
          {submitting ? 'Logging in…' : 'Log in'}
        </button>

        <p className="authpage__switch">
          No account? <Link to="/register">Sign up</Link>
        </p>
      </form>
    </div>
  );
}
