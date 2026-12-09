import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/auth.css';
import PasswordInput from './PasswordInput.jsx';
import { playAuthTransition, firstName } from '../utils/authTransition.js';

export default function LoginModal({ onClose, onSwitch }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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
      onClose();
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
    <div
      className="fixed inset-0 z-[60] bg-ink/70 backdrop-blur-sm flex items-center justify-center px-4"
      onClick={onClose}
    >
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="authpage__form">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-cream/70 hover:text-cream text-xl leading-none"
          aria-label="Close"
        >
          ✕
        </button>

        <h1 className="authpage__title">Welcome back</h1>

        <div className="authpage__content">
          <input
            type="email"
            required
            autoFocus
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
          No account?{' '}
          <a
            href="#signup"
            onClick={(e) => {
              e.preventDefault();
              onSwitch();
            }}
          >
            Sign up
          </a>
        </p>
      </form>
    </div>
  );
}
