import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchProfileStats } from '../api/auth';

export default function Profile() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const isOrganizer = user.role === 'organizer';
  const avatarSrc = isOrganizer ? '/organizer.jpg' : user.role === 'attendee' ? '/attendee.jpg' : null;

  useEffect(() => {
    fetchProfileStats().then(setStats).catch(() => setStats({}));
  }, []);

  const tiles = isOrganizer
    ? [
        { label: 'Events created', value: stats?.events, to: '/organizer' },
        { label: 'Published', value: stats?.published, to: '/organizer' },
        { label: 'Registrations', value: stats?.registrations, to: '/organizer' },
        { label: 'Open support tickets', value: stats?.openTickets, to: '/support' },
      ]
    : [
        { label: 'Tickets booked', value: stats?.registrations, to: '/my-tickets' },
        { label: 'Upcoming events', value: stats?.upcoming, to: '/my-tickets' },
        { label: 'Active support requests', value: stats?.openTickets, to: '/support' },
      ];

  const memberSince = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString([], { month: 'long', year: 'numeric' })
    : null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gold-dark via-[#26306b] to-gold text-cream p-6 sm:p-8">
        <svg viewBox="0 0 400 200" className="absolute -right-10 -top-6 w-80 opacity-15" aria-hidden="true">
          <path d="M24 64 V24 H64 M336 24 H376 V64 M376 136 V176 H336 M64 176 H24 V136" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <div className="relative flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
          {avatarSrc ? (
            <img src={avatarSrc} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-cream/80 shadow-lg" />
          ) : (
            <div className="w-24 h-24 rounded-full bg-gold-light text-ink text-3xl font-semibold flex items-center justify-center border-4 border-cream/80">
              {user.name?.[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <span className="inline-block text-[11px] uppercase tracking-[0.25em] bg-cream/15 px-2.5 py-0.5 rounded-full mb-2">
              {user.role}
            </span>
            <h1 className="text-3xl sm:text-4xl font-serif font-semibold leading-tight break-words">{user.name}</h1>
            <p className="text-cream/80 text-sm mt-1 break-all">{user.email}</p>
          </div>
        </div>
      </div>

      <div className={`grid grid-cols-2 ${isOrganizer ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 mt-5`}>
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="bg-white border border-stone-200 rounded-xl p-4 hover:border-gold/60 hover:shadow-sm transition-all"
          >
            <p className="text-3xl font-serif font-semibold text-ink">{stats === null ? '–' : (t.value ?? 0)}</p>
            <p className="text-xs uppercase tracking-wide text-stone-500 mt-1">{t.label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-5 bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
        <Row label="Full name" value={user.name} />
        <Row label="Email" value={user.email} />
        <Row label="Account type" value={<span className="capitalize">{user.role}</span>} />
        {memberSince && <Row label="Member since" value={memberSince} />}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <Link to="/settings" className="px-4 py-2 text-sm border border-gold/50 text-gold-dark rounded-lg hover:bg-gold/10 transition-colors">
          Account settings
        </Link>
        {isOrganizer ? (
          <Link to="/organizer/events/new" className="px-4 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark transition-colors">
            Create a new event
          </Link>
        ) : (
          <Link to="/" className="px-4 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark transition-colors">
            Discover events
          </Link>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-5 py-3.5">
      <span className="text-xs uppercase tracking-wide text-stone-500">{label}</span>
      <span className="text-sm text-ink break-all">{value}</span>
    </div>
  );
}
