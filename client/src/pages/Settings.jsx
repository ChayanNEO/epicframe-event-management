import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { updateProfile, changePassword, updatePreferences, deactivateAccount } from '../api/auth';
import Avatar from '../components/Avatar.jsx';
import AvatarEditor from '../components/AvatarEditor.jsx';

const inputCls =
  'w-full border border-stone-300 bg-white rounded-lg px-3 py-2.5 text-sm text-ink transition-colors focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 disabled:bg-stone-100 disabled:text-stone-500';
const primaryBtn =
  'inline-flex items-center justify-center bg-gold text-white rounded-lg px-5 py-2.5 text-sm font-medium cursor-pointer hover:bg-gold-dark hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

const errorMessage = (err, fallback) => err.response?.data?.message || fallback;

const SECTIONS = [
  { id: 'profile', label: 'Profile', hint: 'Name and email', icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { id: 'security', label: 'Password & security', hint: 'Change your password', icon: 'M5 11h14v10H5z M8 11V7a4 4 0 1 1 8 0v4' },
  { id: 'notifications', label: 'Email notifications', hint: 'Choose what we email you', icon: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0' },
  { id: 'account', label: 'Account', hint: 'Sign out or deactivate', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8v4 M12 16h.01' },
];

function Icon({ d, className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Card({ title, description, children, tone = 'default' }) {
  return (
    <section
      className={`rounded-2xl border bg-cream p-6 transition-shadow hover:shadow-md ${
        tone === 'danger' ? 'border-red-200' : 'border-stone-200'
      }`}
    >
      <h2 className={`text-lg font-semibold ${tone === 'danger' ? 'text-red-700' : 'text-ink'}`}>{title}</h2>
      {description && <p className="text-sm text-stone-500 mt-1">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-stone-700 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-stone-500 mt-1">{hint}</span>}
    </label>
  );
}

function Status({ state }) {
  if (!state?.text) return null;
  return (
    <p
      role="status"
      className={`text-sm rounded-lg px-3 py-2 border ${
        state.ok ? 'text-emerald-800 bg-emerald-50 border-emerald-200' : 'text-red-700 bg-red-50 border-red-200'
      }`}
    >
      {state.text}
    </p>
  );
}

function PasswordField({ value, onChange, autoComplete, placeholder }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${inputCls} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-stone-400 cursor-pointer hover:text-gold hover:bg-gold/10 transition-colors"
      >
        <Icon
          className="w-4 h-4"
          d={
            visible
              ? 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94 M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19 M14.12 14.12a3 3 0 1 1-4.24-4.24 M1 1l22 22'
              : 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
          }
        />
      </button>
    </div>
  );
}

// 0–4 score from length and character variety.
function passwordStrength(pw) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}
const STRENGTH = [
  { label: 'Too short', bar: 'bg-stone-300' },
  { label: 'Weak', bar: 'bg-red-500' },
  { label: 'Fair', bar: 'bg-amber-500' },
  { label: 'Good', bar: 'bg-lime-600' },
  { label: 'Strong', bar: 'bg-emerald-600' },
];

/* ---------- Sections ---------- */

function ProfileSection({ user, setUser }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const emailChanged = email.trim().toLowerCase() !== user.email;
  const dirty = name.trim() !== user.name || emailChanged;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const payload = { name };
      if (emailChanged) Object.assign(payload, { email, currentPassword: password });
      const { user: updated } = await updateProfile(payload);
      setUser(updated);
      setName(updated.name);
      setEmail(updated.email);
      setPassword('');
      setStatus({ ok: true, text: 'Profile saved.' });
    } catch (err) {
      setStatus({ ok: false, text: errorMessage(err, 'Could not save your profile') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Profile" description="This is how organizers and the support team see you.">
      <div className="pb-5 mb-5 border-b border-stone-200">
        <span className="block text-sm font-medium text-stone-700 mb-3">Profile photo</span>
        <AvatarEditor variant="inline" />
      </div>
      <form onSubmit={save} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name">
            <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputCls} />
          </Field>
          <Field label="Email address" hint="Tickets and updates are sent here.">
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={inputCls} />
          </Field>
        </div>
        {emailChanged && (
          <Field label="Current password" hint="Needed to confirm an email change.">
            <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
          </Field>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Account type">
            <input disabled value={user.role.charAt(0).toUpperCase() + user.role.slice(1)} className={inputCls} />
          </Field>
          <Field label="Member since">
            <input
              disabled
              value={user.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
              className={inputCls}
            />
          </Field>
        </div>
        <Status state={status} />
        <div className="flex items-center gap-3">
          <button disabled={busy || !dirty || (emailChanged && !password)} className={primaryBtn}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setName(user.name);
                setEmail(user.email);
                setPassword('');
                setStatus(null);
              }}
              className="text-sm text-stone-600 cursor-pointer hover:text-ink transition-colors"
            >
              Discard
            </button>
          )}
        </div>
      </form>
    </Card>
  );
}

function SecuritySection() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const strength = passwordStrength(next);
  const mismatch = confirm && next !== confirm;
  const canSubmit = current && next.length >= 8 && next === confirm;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      setStatus({ ok: true, text: 'Password updated. Use your new password next time you log in.' });
    } catch (err) {
      setStatus({ ok: false, text: errorMessage(err, 'Could not update your password') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Change password" description="Use at least 8 characters. A mix of upper and lower case, numbers and symbols is strongest.">
      <form onSubmit={submit} className="space-y-4 max-w-md">
        <Field label="Current password">
          <PasswordField value={current} onChange={setCurrent} autoComplete="current-password" />
        </Field>
        <Field label="New password">
          <PasswordField value={next} onChange={setNext} autoComplete="new-password" />
        </Field>
        {next && (
          <div>
            <div className="flex gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= strength ? STRENGTH[strength].bar : 'bg-stone-200'}`} />
              ))}
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Strength: <span className="font-medium text-stone-700">{next.length < 8 ? 'Too short' : STRENGTH[strength].label}</span>
            </p>
          </div>
        )}
        <Field label="Confirm new password">
          <PasswordField value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </Field>
        {mismatch && <p className="text-xs text-red-600 -mt-2">Passwords don’t match.</p>}
        <Status state={status} />
        <button disabled={busy || !canSubmit} className={primaryBtn}>
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </Card>
  );
}

const PREFS = [
  { key: 'scheduleChanges', label: 'Schedule changes', text: 'When a session at an event you’re attending is added, moved or cancelled.' },
  { key: 'announcements', label: 'Organizer announcements', text: 'Updates organizers post for events you’re registered for.' },
  { key: 'support', label: 'Support replies', text: 'Replies to your help requests and live chats.' },
];

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
        checked ? 'bg-gold' : 'bg-stone-300 hover:bg-stone-400'
      }`}
    >
      <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

function NotificationsSection({ user, setUser }) {
  const [saving, setSaving] = useState(null);
  const [status, setStatus] = useState(null);
  const prefs = user.emailPreferences || { scheduleChanges: true, announcements: true, support: true };

  const toggle = async (key, value) => {
    setSaving(key);
    setStatus(null);
    try {
      const { user: updated } = await updatePreferences({ [key]: value });
      setUser(updated);
    } catch (err) {
      setStatus({ ok: false, text: errorMessage(err, 'Could not save that preference') });
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card title="Email notifications" description="Pick which emails you get. Everything still appears in your in-app notifications.">
      <ul className="divide-y divide-stone-200">
        <li className="flex items-start justify-between gap-4 py-4 first:pt-0">
          <div>
            <p className="font-medium text-ink">Ticket confirmations & cancellations</p>
            <p className="text-sm text-stone-500">Receipts for your bookings. These are always sent.</p>
          </div>
          <Toggle checked disabled label="Ticket confirmations (always on)" onChange={() => {}} />
        </li>
        {PREFS.map((p) => (
          <li key={p.key} className="flex items-start justify-between gap-4 py-4 last:pb-0 rounded-lg transition-colors hover:bg-gold/5 -mx-2 px-2">
            <div>
              <p className="font-medium text-ink">{p.label}</p>
              <p className="text-sm text-stone-500">{p.text}</p>
            </div>
            <Toggle checked={prefs[p.key]} disabled={saving === p.key} label={p.label} onChange={(v) => toggle(p.key, v)} />
          </li>
        ))}
      </ul>
      {status && (
        <div className="mt-4">
          <Status state={status} />
        </div>
      )}
      <p className="text-xs text-stone-500 mt-4">Changes save automatically.</p>
    </Card>
  );
}

function AccountSection({ user, logout }) {
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const signOut = () => {
    logout();
    window.location.href = '/';
  };

  const deactivate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await deactivateAccount(password);
      signOut();
    } catch (err) {
      setStatus({ ok: false, text: errorMessage(err, 'Could not deactivate your account') });
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card title="Sign out" description="Sign out of EpicFrame on this device.">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={signOut} className="px-5 py-2.5 text-sm font-medium rounded-lg border border-stone-300 text-ink cursor-pointer hover:border-gold hover:text-gold hover:bg-gold/5 transition-colors">
            Sign out
          </button>
          <Link to="/profile" className="text-sm text-gold-dark font-medium hover:text-gold hover:underline underline-offset-4">
            View my profile →
          </Link>
        </div>
      </Card>

      {user.role === 'admin' ? (
        <Card title="Admin account" description="Admin accounts can’t be deactivated from Settings, so the platform is never left without an administrator." />
      ) : (
        <Card
          tone="danger"
          title="Deactivate account"
          description={
            user.role === 'organizer'
              ? 'You’ll be signed out and won’t be able to log in. Your events stay as they are. An admin can reactivate your account.'
              : 'You’ll be signed out and won’t be able to log in. Your existing tickets aren’t cancelled. An admin can reactivate your account.'
          }
        >
          {!confirming ? (
            <button
              onClick={() => setConfirming(true)}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-red-300 text-red-700 cursor-pointer hover:bg-red-50 hover:border-red-400 transition-colors"
            >
              Deactivate my account
            </button>
          ) : (
            <form onSubmit={deactivate} className="space-y-3 max-w-md">
              <Field label="Enter your password to confirm">
                <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
              </Field>
              <Status state={status} />
              <div className="flex items-center gap-3">
                <button
                  disabled={busy || !password}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-red-600 text-white cursor-pointer hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {busy ? 'Deactivating…' : 'Yes, deactivate'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    setPassword('');
                    setStatus(null);
                  }}
                  className="text-sm text-stone-600 cursor-pointer hover:text-ink transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}

/* ---------- Page ---------- */

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const [active, setActive] = useState('profile');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <p className="font-script text-gold text-xl mb-1">Account</p>
        <h1 className="text-3xl font-serif text-ink">Settings</h1>
        <p className="text-stone-500 mt-1">Manage your profile, password and email preferences.</p>
      </div>

      <div className="grid lg:grid-cols-[260px_1fr] gap-8 items-start">
        <aside className="lg:sticky lg:top-24 space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-cream p-4">
            <Avatar user={user} className="w-12 h-12 border-2 border-gold-light flex-shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-ink truncate">{user.name}</p>
              <p className="text-xs text-stone-500 truncate">{user.email}</p>
            </div>
          </div>

          <nav aria-label="Settings sections" className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible -mx-1 px-1 pb-1 lg:pb-0">
            {SECTIONS.map((s) => {
              const isActive = active === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group flex items-center gap-3 text-left rounded-xl px-3 py-2.5 whitespace-nowrap lg:whitespace-normal cursor-pointer transition-all ${
                    isActive ? 'bg-gold text-white shadow-sm' : 'text-stone-600 hover:bg-gold/10 hover:text-ink lg:hover:translate-x-1'
                  }`}
                >
                  <Icon d={s.icon} className={`w-5 h-5 flex-shrink-0 ${isActive ? '' : 'text-gold group-hover:text-gold-dark'}`} />
                  <span>
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className={`hidden lg:block text-xs ${isActive ? 'text-white/80' : 'text-stone-400'}`}>{s.hint}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          {active === 'profile' && <ProfileSection user={user} setUser={setUser} />}
          {active === 'security' && <SecuritySection />}
          {active === 'notifications' && <NotificationsSection user={user} setUser={setUser} />}
          {active === 'account' && <AccountSection user={user} logout={logout} />}
        </div>
      </div>
    </div>
  );
}
