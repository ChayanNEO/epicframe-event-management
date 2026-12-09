import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/auth.css';
import PasswordInput from './PasswordInput.jsx';
import { playAuthTransition } from '../utils/authTransition.js';

export default function SignupModal({ onClose, onSwitch }) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'attendee' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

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
      const user = await register(form);
      // Play the framing animation, swap to the homepage behind it, then reveal.
      const transition = playAuthTransition('Welcome to EpicFrame');
      await transition.covered;
      onClose();
      // Everyone lands on the homepage after signing in or up, whatever their role.
      navigate('/', { replace: true });
      window.scrollTo({ top: 0 });
      transition.reveal();
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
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

        <h1 className="authpage__title">Join us</h1>

        <div className="authpage__content">
          <input
            type="text"
            required
            autoFocus
            placeholder="Full name"
            value={form.name}
            onChange={update('name')}
            className="authpage__input"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={form.email}
            onChange={update('email')}
            className="authpage__input"
          />
          <PasswordInput
            required
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={form.password}
            onChange={update('password')}
            className="authpage__input"
          />
          <div className="authpage__row">
            <label>
              <input
                type="radio"
                name="role"
                value="attendee"
                checked={form.role === 'attendee'}
                onChange={update('role')}
              />
              Attendee
            </label>
            <label>
              <input
                type="radio"
                name="role"
                value="organizer"
                checked={form.role === 'organizer'}
                onChange={update('role')}
              />
              Organizer
            </label>
          </div>
        </div>

        {error && <p className="authpage__error">{error}</p>}

        <button type="submit" disabled={submitting} className="authpage__button">
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>

        <p className="authpage__switch">
          Already have an account?{' '}
          <a
            href="#login"
            onClick={(e) => {
              e.preventDefault();
              onSwitch();
            }}
          >
            Log in
          </a>
        </p>
      </form>
    </div>
  );
}
