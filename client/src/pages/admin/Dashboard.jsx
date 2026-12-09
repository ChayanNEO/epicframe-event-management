import { useEffect, useMemo, useState } from 'react';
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

const COLORS = ['#3450c9', '#7b90e0', '#1c2340', '#c9a227', '#5b6b96'];
const ROLE_LABELS = { attendee: 'Attendee', organizer: 'Organizer', admin: 'Admin' };

const PANEL = 'border-2 border-ink/80 rounded-xl bg-cream transition-all duration-200 hover:border-ink hover:shadow-lg hover:-translate-y-0.5';
const INPUT = 'border-2 border-ink/50 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-ink transition-colors';

function StatCard({ label, value, highlight }) {
  return (
    <div
      className={`border-2 rounded-xl p-4 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 ${
        highlight ? 'bg-gold border-ink hover:border-ink' : 'border-ink/80 bg-cream hover:border-ink'
      }`}
    >
      <p className={`text-2xl font-serif ${highlight ? 'text-cream' : 'text-ink'}`}>{value}</p>
      <p className={`text-xs uppercase tracking-wide mt-1 ${highlight ? 'text-cream/80' : 'text-stone-500'}`}>{label}</p>
    </div>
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

  if (loading || !stats) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <p className="font-script text-gold text-xl mb-1">Admin Dashboard</p>
        <h1 className="text-3xl font-serif text-ink">Welcome back, {me?.name?.split(' ')[0]}</h1>
        <p className="text-stone-500 mt-1">Platform-wide users, activity, and moderation.</p>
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
        <StatCard label="Platform revenue" value={`₹${stats.totalRevenue}`} />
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
                  <Tooltip />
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
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-gold/10"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{u.name}</p>
                    <p className="text-xs text-stone-500 truncate">{u.email}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full border border-ink/30 bg-gold/10 text-gold-dark whitespace-nowrap capitalize">
                    {u.role}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-serif text-ink">All users</h2>
          <button
            onClick={() => setShowAddUser((s) => !s)}
            className="border-2 border-ink bg-gold text-cream rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
          >
            {showAddUser ? 'Cancel' : '+ Add user'}
          </button>
        </div>

        {showAddUser && (
          <form
            onSubmit={handleCreateUser}
            className="border-2 border-ink/80 rounded-xl p-5 mb-4 bg-cream grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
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
              className="border-2 border-ink bg-gold text-cream rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 hover:bg-gold-dark hover:shadow-md disabled:opacity-50 cursor-pointer"
            >
              {adding ? 'Creating…' : 'Create user'}
            </button>
            {addError && <p className="text-red-600 text-sm sm:col-span-2 lg:col-span-5">{addError}</p>}
          </form>
        )}

        <div className="border-2 border-ink/80 rounded-xl overflow-hidden">
          <div className="max-h-[32rem] overflow-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-gold/10 text-stone-500 text-xs uppercase tracking-wide sticky top-0 border-b-2 border-ink/80">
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
                {users.map((u) => {
                  const isSelf = u._id === me?.id;
                  const busy = busyId === u._id;
                  return (
                    <tr key={u._id} className="border-t border-ink/20 transition-colors hover:bg-gold/10">
                      <td className="px-4 py-2 text-ink font-medium">{u.name}</td>
                      <td className="px-4 py-2 text-stone-500">{u.email}</td>
                      <td className="px-4 py-2">
                        <select
                          value={u.role}
                          disabled={isSelf || busy}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          className="border-2 border-ink/50 rounded px-2 py-1 text-xs bg-white focus:outline-none focus:border-ink transition-colors disabled:opacity-50"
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
                          className={`text-xs px-2 py-0.5 rounded-full border transition-all duration-200 disabled:opacity-50 cursor-pointer hover:shadow-sm ${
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
                          className="text-xs font-medium text-red-600 hover:text-red-800 hover:underline transition-colors disabled:opacity-40 disabled:no-underline cursor-pointer"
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
