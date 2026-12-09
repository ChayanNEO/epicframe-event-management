import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/auth.css';

const roleHome = (role) => (role === 'organizer' ? '/organizer' : role === 'admin' ? '/admin' : '/dashboard');

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'attendee' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(roleHome(user.role));
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="authpage -mt-20">
      <img src="/auth-bg.jpeg" alt="" className="authpage__img" />
      <form onSubmit={handleSubmit} className="authpage__form">
        <h1 className="authpage__title">Join us</h1>

        <div className="authpage__content">
          <input
            type="text"
            required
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
          <input
            type="password"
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
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
