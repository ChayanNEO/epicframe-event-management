import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/auth.css';
import PasswordInput from '../components/PasswordInput.jsx';
import { playAuthTransition, firstName } from '../utils/authTransition.js';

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
      const name = firstName(user);
      // Play the framing animation, swap to the homepage behind it, then reveal.
      const transition = playAuthTransition(`Welcome back${name ? `, ${name}` : ''}`);
      await transition.covered;
      // Everyone lands on the homepage after signing in or up, whatever their role.
      navigate('/', { replace: true });
      window.scrollTo({ top: 0 });
      transition.reveal();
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
          <PasswordInput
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
