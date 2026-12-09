import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  getAdminStats,
  listUsers,
  createUser,
  deleteUser,
  updateUserRole,
  updateUserStatus,
} from '../../api/admin';
import Loader from '../../components/Loader.jsx';
import Avatar from '../../components/Avatar.jsx';
import { CHAT_ASSISTANT_ENABLED } from '../../constants/features';

const COLORS = ['#3450c9', '#7b90e0', '#1c2340', '#c9a227', '#5b6b96'];
const ROLE_LABELS = { attendee: 'Attendee', organizer: 'Organizer', admin: 'Admin' };

const PANEL = 'border border-stone-200 rounded-xl bg-cream transition-all duration-300 hover:shadow-lg hover:border-gold/40';
const INPUT = 'border border-stone-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20 transition-colors';
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function StatCard({ label, value, highlight, to }) {
  const cls = `group block rounded-xl p-4 border transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
    highlight ? 'bg-gold border-gold hover:bg-gold-dark' : 'bg-cream border-stone-200 hover:border-gold/50 hover:bg-white'
  } ${to ? 'cursor-pointer' : 'cursor-default'}`;
  const body = (
    <>
      <p className={`text-2xl font-serif transition-all duration-300 origin-left group-hover:scale-110 ${highlight ? 'text-cream' : 'text-ink group-hover:text-gold'}`}>{value}</p>
      <p className={`text-xs uppercase tracking-wide mt-1 transition-colors ${highlight ? 'text-cream/80' : 'text-stone-500 group-hover:text-gold-dark'}`}>{label}</p>
    </>
  );
  return to ? (
    <a href={to} className={cls}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Meter({ label, value, max, tone = 'bg-gold' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-stone-500 mb-1">
        <span>{label}</span>
        <span className="font-medium text-stone-700">
          {value}/{max} · {pct}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
        <div className={`h-full rounded-full ${tone} transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// Admin counterpart of the attendee "next ticket" / organizer "next event" card: overall platform health.
function PlatformSnapshot({ stats }) {
  return (
    <div className="group bg-cream border border-gold/30 rounded-xl p-5 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/60">
      <div className="grid sm:grid-cols-3 gap-3 mb-5">
        {[
          ['Upcoming events', stats.upcomingEventCount],
          ['Registrations', stats.totalRegistrations],
          ['Revenue', inr(stats.totalRevenue)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-white border border-stone-200 px-3 py-2 transition-colors hover:border-gold/50 hover:bg-gold/5">
            <p className="text-stone-400 text-[11px] uppercase tracking-wide">{k}</p>
            <p className="text-ink text-lg font-semibold">{v}</p>
          </div>
        ))}
      </div>
      <div className="space-y-3">
        <Meter label="Active accounts" value={stats.activeUsers} max={stats.totalUsers} tone="bg-emerald-600" />
        <Meter label="Events published" value={stats.publishedEvents} max={stats.totalEvents} />
        <Meter label="Joined in the last 30 days" value={stats.newUsers} max={stats.totalUsers} tone="bg-gold-light" />
      </div>
    </div>
  );
}

function UpcomingEventRow({ event }) {
  const pct = event.capacity > 0 ? Math.round((event.sold / event.capacity) * 100) : 0;
  return (
    <Link
      to={`/events/${event._id}`}
      className="group flex items-center justify-between gap-4 border border-stone-200 rounded-lg px-4 py-3 hover:border-gold/50 hover:bg-gold/5 hover:translate-x-1 hover:shadow-md transition-all duration-200"
    >
      <div className="min-w-0">
        <p className="font-medium text-ink truncate transition-colors group-hover:text-gold">{event.title}</p>
        <p className="text-xs text-stone-500 truncate">
          {new Date(event.date).toLocaleDateString()} • {event.venue} • by {event.organizer}
        </p>
      </div>
      <div className="text-right flex-shrink-0">
        <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full capitalize ${event.status === 'published' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'}`}>
          {event.status}
        </span>
        <p className="text-xs text-stone-500 mt-1">
          {event.sold}/{event.capacity} sold · {pct}%
        </p>
      </div>
    </Link>
  );
}

function EmptyChart({ message }) {
  return <div className="h-64 flex items-center justify-center text-sm text-stone-400">{message}</div>;
}

export default function Dashboard() {
  const { user: me } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'attendee' });
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const refresh = () =>
    Promise.all([getAdminStats(), listUsers()]).then(([s, u]) => {
      setStats(s);
      setUsers(u);
    });

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const roleData = useMemo(
    () => Object.entries(stats?.byRole || {}).map(([name, value]) => ({ name: ROLE_LABELS[name] || name, value })),
    [stats]
  );

  const handleRoleChange = async (id, role) => {
    setBusyId(id);
    setError('');
    try {
      await updateUserRole(id, role);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update role');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusToggle = async (u) => {
    setBusyId(u._id);
    setError('');
    try {
      await updateUserStatus(u._id, !u.isActive);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!confirm(`Delete ${u.name} (${u.email})? This also removes their events/registrations. This cannot be undone.`)) {
      return;
    }
    setBusyId(u._id);
    setError('');
    try {
      await deleteUser(u._id);
      await refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setAddError('');
    setAdding(true);
    try {
      await createUser(newUser);
      setNewUser({ name: '', email: '', password: '', role: 'attendee' });
      setShowAddUser(false);
      await refresh();
    } catch (err) {
      setAddError(err.response?.data?.message || 'Failed to create user');
    } finally {
      setAdding(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (roleFilter === 'all' || (roleFilter === 'inactive' ? !u.isActive : u.role === roleFilter)) &&
        (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  }, [users, query, roleFilter]);

  const showInactive = () => {
    setRoleFilter('inactive');
    setQuery('');
    document.getElementById('all-users')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading || !stats) return <Loader />;

  const inactiveList = users.filter((u) => !u.isActive);
  const quickLinks = [
    ...(CHAT_ASSISTANT_ENABLED ? [['/admin/chats', 'Live chats']] : []),
    ['/notifications', 'Notifications'],
    ['/settings', 'Settings'],
    ['/profile', 'My profile'],
    ['/', 'View the public site'],
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="font-script text-gold text-xl mb-1">Admin Dashboard</p>
          <h1 className="text-3xl font-serif text-ink">Welcome back, {me?.name?.split(' ')[0]}</h1>
          <p className="text-stone-500 mt-1">Platform-wide users, activity, and moderation.</p>
        </div>
        <button
          onClick={() => {
            setShowAddUser(true);
            document.getElementById('all-users')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="self-start sm:self-auto bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium cursor-pointer hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap"
        >
          + Add user
        </button>
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total users" value={stats.totalUsers} />
        <StatCard label="Active users" value={stats.activeUsers} highlight />
        <StatCard label="Inactive users" value={stats.inactiveUsers} />
        <StatCard label="New users (30d)" value={stats.newUsers} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <StatCard label="Total events" value={stats.totalEvents} />
        <StatCard label="Confirmed registrations" value={stats.totalRegistrations} />
        <StatCard label="Platform revenue" value={inr(stats.totalRevenue)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        <div className="lg:col-span-2 space-y-10">
          <section>
            <h2 className="text-xl font-serif text-ink mb-4">Platform snapshot</h2>
            <PlatformSnapshot stats={stats} />
          </section>

          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-serif text-ink">Coming up on the platform</h2>
                <p className="text-sm text-stone-500">The next events across all organizers.</p>
              </div>
            </div>
            {stats.upcomingEvents.length === 0 ? (
              <div className="border border-dashed border-gold/40 rounded-xl p-8 text-center text-stone-500 transition-all duration-300 hover:border-gold hover:bg-gold/5">
                No upcoming events on the platform yet.
              </div>
            ) : (
              <div className="space-y-3">
                {stats.upcomingEvents.map((e) => (
                  <UpcomingEventRow key={e._id} event={e} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <div className={`p-5 ${PANEL}`}>
            <h3 className="font-semibold text-ink mb-3">Needs your attention</h3>
            {inactiveList.length === 0 && stats.draftEvents === 0 ? (
              <p className="text-sm text-stone-500">All caught up — nothing waiting on you.</p>
            ) : (
              <ul className="space-y-2">
                {inactiveList.length > 0 && (
                  <li>
                    <button
                      onClick={showInactive}
                      className="w-full text-left text-sm rounded-lg px-3 py-2 bg-red-50 text-red-900 cursor-pointer transition-all duration-200 hover:translate-x-1 hover:bg-red-100"
                    >
                      <span className="font-medium">
                        {inactiveList.length} deactivated account{inactiveList.length === 1 ? '' : 's'}
                      </span>
                      <span className="block text-xs text-red-700 mt-0.5">Review and reactivate if needed →</span>
                    </button>
                  </li>
                )}
                {stats.draftEvents > 0 && (
                  <li className="text-sm rounded-lg px-3 py-2 bg-amber-50 text-amber-900 cursor-default transition-all duration-200 hover:translate-x-1 hover:bg-amber-100">
                    <span className="font-medium">
                      {stats.draftEvents} event{stats.draftEvents === 1 ? '' : 's'} still in draft
                    </span>
                    <span className="block text-xs text-amber-700 mt-0.5">Not visible to attendees until organizers publish them</span>
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className={`p-5 ${PANEL}`}>
            <h3 className="font-semibold text-ink mb-3">Quick links</h3>
            <div className="flex flex-col gap-1 text-sm">
              {quickLinks.map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  className="group/q flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-gold-dark font-medium hover:bg-gold/10 hover:text-gold hover:pl-3 transition-all duration-200"
                >
                  {label}
                  <span className="opacity-0 -translate-x-1 transition-all group-hover/q:opacity-100 group-hover/q:translate-x-0">→</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <div className={`lg:col-span-2 p-5 ${PANEL}`}>
          <h2 className="text-lg font-semibold text-ink mb-3">Signups over time</h2>
          {stats.signupsOverTime.length === 0 ? (
            <EmptyChart message="No signups yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.signupsOverTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" name="signups" stroke={COLORS[0]} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`p-5 ${PANEL}`}>
          <h2 className="text-lg font-semibold text-ink mb-3">Users by role</h2>
          {roleData.length === 0 ? (
            <EmptyChart message="No users yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={roleData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {roleData.map((entry, i) => (
                      <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <div className={`lg:col-span-2 p-5 ${PANEL}`}>
          <h2 className="text-lg font-semibold text-ink mb-3">Top organizers</h2>
          {stats.topOrganizers.length === 0 ? (
            <EmptyChart message="No organizer activity yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.topOrganizers}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: 'rgba(52,80,201,0.08)' }} />
                  <Bar dataKey="events" name="events created" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={`p-5 ${PANEL}`}>
          <h2 className="text-lg font-semibold text-ink mb-3">Recent signups</h2>
          {stats.recentSignups.length === 0 ? (
            <p className="text-sm text-stone-500">No signups yet.</p>
          ) : (
            <ul className="space-y-2">
              {stats.recentSignups.map((u) => (
                <li
                  key={u.email}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 -mx-2 cursor-default transition-all duration-200 hover:bg-gold/10 hover:translate-x-1"
                >
                  <Avatar user={u} className="w-8 h-8 flex-shrink-0" textClassName="text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink truncate">{u.name}</p>
                    <p className="text-xs text-stone-500 truncate">{u.email}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gold/10 text-gold-dark whitespace-nowrap capitalize">
                    {u.role}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <section id="all-users" className="scroll-mt-24">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-serif text-ink">All users</h2>
          <button
            onClick={() => setShowAddUser((s) => !s)}
            className="bg-gold text-cream rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
          >
            {showAddUser ? 'Cancel' : '+ Add user'}
          </button>
        </div>

        {showAddUser && (
          <form
            onSubmit={handleCreateUser}
            className="border border-stone-200 rounded-xl p-5 mb-4 bg-cream grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div className="flex flex-col gap-1">
              <label className="text-xs text-stone-500 uppercase tracking-wide">Name</label>
              <input
                required
                value={newUser.name}
                onChange={(e) => setNewUser((f) => ({ ...f, name: e.target.value }))}
                className={INPUT}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-stone-500 uppercase tracking-wide">Email</label>
              <input
                required
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser((f) => ({ ...f, email: e.target.value }))}
                className={INPUT}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-stone-500 uppercase tracking-wide">Password</label>
              <input
                required
                minLength={6}
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser((f) => ({ ...f, password: e.target.value }))}
                className={INPUT}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-stone-500 uppercase tracking-wide">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser((f) => ({ ...f, role: e.target.value }))}
                className={INPUT}
              >
                <option value="attendee">Attendee</option>
                <option value="organizer">Organizer</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={adding}
              className="bg-gold text-cream rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 hover:bg-gold-dark hover:shadow-md disabled:opacity-50 cursor-pointer"
            >
              {adding ? 'Creating…' : 'Create user'}
            </button>
            {addError && <p className="text-red-600 text-sm sm:col-span-2 lg:col-span-5">{addError}</p>}
          </form>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email"
            className={`${INPUT} sm:w-72`}
          />
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter users">
            {[
              ['all', 'All'],
              ['attendee', 'Attendees'],
              ['organizer', 'Organizers'],
              ['admin', 'Admins'],
              ['inactive', 'Inactive'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={roleFilter === key}
                onClick={() => setRoleFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full cursor-pointer transition-all duration-200 ${
                  roleFilter === key ? 'bg-gold text-white shadow-sm' : 'bg-white border border-stone-200 text-stone-600 hover:border-gold/50 hover:text-gold-dark hover:bg-gold/5'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-stone-200 rounded-xl overflow-hidden bg-cream transition-shadow duration-300 hover:shadow-lg">
          <div className="max-h-[32rem] overflow-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-[#e6eaf6] text-stone-500 text-xs uppercase tracking-wide sticky top-0 z-10 border-b border-stone-200">
                <tr>
                  <th className="text-left px-4 py-2">Name</th>
                  <th className="text-left px-4 py-2">Email</th>
                  <th className="text-left px-4 py-2">Role</th>
                  <th className="text-left px-4 py-2">Status</th>
                  <th className="text-left px-4 py-2">Joined</th>
                  <th className="text-left px-4 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                      No users match this search.
                    </td>
                  </tr>
                )}
                {filteredUsers.map((u) => {
                  const isSelf = u._id === me?.id;
                  const busy = busyId === u._id;
                  return (
                    <tr key={u._id} className="group border-t border-stone-200 transition-colors hover:bg-gold/10">
                      <td className="px-4 py-2 text-ink font-medium">
                        <span className="flex items-center gap-2.5">
                          <Avatar user={u} className="w-7 h-7 flex-shrink-0 transition-transform group-hover:scale-110" textClassName="text-xs" />
                          <span className="transition-colors group-hover:text-gold">{u.name}</span>
                          {isSelf && <span className="text-[10px] uppercase tracking-wide text-stone-400">(you)</span>}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-stone-500">{u.email}</td>
                      <td className="px-4 py-2">
                        <select
                          value={u.role}
                          disabled={isSelf || busy}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className="border border-stone-300 rounded px-2 py-1 text-xs bg-white cursor-pointer hover:border-gold focus:outline-none focus:border-gold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <option value="attendee">Attendee</option>
                          <option value="organizer">Organizer</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <button
                          onClick={() => handleStatusToggle(u)}
                          disabled={isSelf || busy}
                          className={`text-xs px-2 py-0.5 rounded-full border transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer hover:shadow-sm hover:scale-105 ${
                            u.isActive
                              ? 'bg-green-50 text-green-700 border-green-700/40 hover:border-green-700'
                              : 'bg-red-50 text-red-700 border-red-700/40 hover:border-red-700'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-4 py-2 text-stone-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-2">
                        <button
                          onClick={() => handleDeleteUser(u)}
                          disabled={isSelf || busy}
                          className="text-xs font-medium px-2 py-1 -mx-2 rounded-md text-red-600 hover:text-red-800 hover:bg-red-50 transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
