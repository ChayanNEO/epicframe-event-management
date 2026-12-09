import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../../context/AuthContext.jsx';
import { listMyEvents, deleteEvent, togglePublish, eventRegistrations } from '../../api/events';

const COLORS = ['#3450c9', '#7b90e0', '#1c2340', '#c9a227', '#5b6b96'];

function StatCard({ label, value }) {
  return (
    <div className="border border-stone-200 rounded-xl p-4 bg-cream">
      <p className="text-2xl font-serif text-ink">{value}</p>
      <p className="text-xs text-stone-500 uppercase tracking-wide mt-1">{label}</p>
    </div>
  );
}

function EmptyChart({ message }) {
  return <div className="h-64 flex items-center justify-center text-sm text-stone-400">{message}</div>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = () =>
    listMyEvents().then((myEvents) => {
      setEvents(myEvents);
      return Promise.all(myEvents.map((event) => eventRegistrations(event._id).catch(() => []))).then(
        (perEvent) => {
          setRegistrations(myEvents.flatMap((event, i) => perEvent[i].map((r) => ({ ...r, event }))));
        }
      );
    });

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this event? This cannot be undone.')) return;
    await deleteEvent(id);
    refresh();
  };

  const handlePublishToggle = async (id) => {
    await togglePublish(id);
    refresh();
  };

  const confirmed = useMemo(() => registrations.filter((r) => r.status === 'confirmed'), [registrations]);

  const totalRegistrations = useMemo(() => confirmed.reduce((sum, r) => sum + r.quantity, 0), [confirmed]);
  const totalRevenue = useMemo(() => confirmed.reduce((sum, r) => sum + r.totalPrice, 0), [confirmed]);
  const checkedInCount = useMemo(
    () => confirmed.filter((r) => r.checkedIn).reduce((sum, r) => sum + r.quantity, 0),
    [confirmed]
  );
  const ticketsSold = useMemo(
    () => events.reduce((sum, e) => sum + e.ticketTypes.reduce((s, t) => s + t.sold, 0), 0),
    [events]
  );

  const registrationsOverTime = useMemo(() => {
    const byDay = {};
    confirmed.forEach((r) => {
      const day = new Date(r.createdAt).toISOString().slice(0, 10);
      byDay[day] = byDay[day] || { date: day, registrations: 0, checkedIn: 0 };
      byDay[day].registrations += r.quantity;
      if (r.checkedIn) byDay[day].checkedIn += r.quantity;
    });
    return Object.values(byDay).sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [confirmed]);

  const ticketTypeBreakdown = useMemo(() => {
    const byType = {};
    confirmed.forEach((r) => {
      byType[r.ticketType] = (byType[r.ticketType] || 0) + r.quantity;
    });
    return Object.entries(byType).map(([name, value]) => ({ name, value }));
  }, [confirmed]);

  const revenueByEvent = useMemo(() => {
    return events
      .map((e) => ({
        name: e.title.length > 14 ? `${e.title.slice(0, 14)}…` : e.title,
        revenue: confirmed.filter((r) => r.event._id === e._id).reduce((sum, r) => sum + r.totalPrice, 0),
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [events, confirmed]);

  const recentRegistrations = useMemo(
    () => [...confirmed].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6),
    [confirmed]
  );

  if (loading) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="font-script text-gold text-xl mb-1">Organizer Dashboard</p>
          <h1 className="text-3xl font-serif text-ink">Welcome back, {firstName}</h1>
          <p className="text-stone-500 mt-1">Here's how your events are performing.</p>
        </div>
        <Link
          to="/organizer/events/new"
          className="bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark transition-colors whitespace-nowrap"
        >
          + New event
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
        <StatCard label="Total events" value={events.length} />
        <StatCard label="Registrations" value={totalRegistrations} />
        <StatCard label="Checked-in" value={checkedInCount} />
        <StatCard label="Tickets sold" value={ticketsSold} />
        <StatCard label="Revenue" value={`₹${totalRevenue}`} />
      </div>

      <section className="mb-10">
        <h2 className="text-xl font-serif text-ink mb-4">Your events</h2>
        {events.length === 0 ? (
          <div className="border border-dashed border-gold/40 rounded-xl p-8 text-center">
            <p className="text-stone-500 mb-3">You haven't created any events yet.</p>
            <Link
              to="/organizer/events/new"
              className="inline-block bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark transition-colors"
            >
              Create your first event
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event._id}
                className="border border-stone-200 rounded-xl p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between transition-all duration-200 hover:border-gold/50 hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="min-w-0">
                  <Link to={`/events/${event._id}`} className="font-semibold text-ink hover:text-gold-dark hover:underline transition-colors">
                    {event.title}
                  </Link>
                  <p className="text-sm text-stone-500">
                    {new Date(event.date).toLocaleDateString()} • {event.venue}
                  </p>
                  <span
                    className={`inline-block text-xs mt-1 px-2 py-0.5 rounded-full capitalize ${
                      event.status === 'published' ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-slate-600'
                    }`}
                  >
                    {event.status}
                  </span>
                </div>
                <div className="flex gap-x-3 gap-y-1 text-sm flex-wrap md:justify-end md:shrink-0 md:max-w-[50%]">
                  <Link to={`/organizer/events/${event._id}/edit`} className="text-gold-dark font-medium hover:text-gold hover:underline transition-colors">
                    Edit
                  </Link>
                  <Link to={`/organizer/events/${event._id}/analytics`} className="text-gold-dark font-medium hover:text-gold hover:underline transition-colors">
                    Analytics
                  </Link>
                  <Link to={`/organizer/events/${event._id}/approvals`} className="text-gold-dark font-medium hover:text-gold hover:underline transition-colors">
                    Approvals
                  </Link>
                  <Link to={`/organizer/events/${event._id}/announcements`} className="text-gold-dark font-medium hover:text-gold hover:underline transition-colors">
                    Announcements
                  </Link>
                  <button onClick={() => handlePublishToggle(event._id)} className="text-gold-dark font-medium hover:text-gold hover:underline transition-colors cursor-pointer">
                    {event.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button onClick={() => handleDelete(event._id)} className="text-red-600 font-medium hover:text-red-800 hover:underline transition-colors cursor-pointer">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {events.length > 0 && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
            <div className="lg:col-span-2 border border-stone-200 rounded-xl p-5">
              <h2 className="text-lg font-semibold text-ink mb-3">Registrations overview</h2>
              {registrationsOverTime.length === 0 ? (
                <EmptyChart message="No registrations yet." />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={registrationsOverTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="registrations" stroke={COLORS[0]} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="checkedIn" name="checked-in" stroke={COLORS[1]} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="border border-stone-200 rounded-xl p-5">
              <h2 className="text-lg font-semibold text-ink mb-3">Registrations by ticket type</h2>
              {ticketTypeBreakdown.length === 0 ? (
                <EmptyChart message="No registrations yet." />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={ticketTypeBreakdown} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {ticketTypeBreakdown.map((entry, i) => (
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 border border-stone-200 rounded-xl p-5">
              <h2 className="text-lg font-semibold text-ink mb-3">Revenue by event</h2>
              {revenueByEvent.every((e) => e.revenue === 0) ? (
                <EmptyChart message="No revenue yet." />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueByEvent}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="revenue" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="border border-stone-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-ink">Recent registrations</h2>
              </div>
              {recentRegistrations.length === 0 ? (
                <p className="text-sm text-stone-500">No registrations yet.</p>
              ) : (
                <ul className="space-y-3">
                  {recentRegistrations.map((r) => (
                    <li key={r._id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{r.attendee?.name}</p>
                        <p className="text-xs text-stone-500 truncate">{r.event.title}</p>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${
                          r.checkedIn ? 'bg-green-50 text-green-700' : 'bg-gold/10 text-gold-dark'
                        }`}
                      >
                        {r.checkedIn ? 'Checked-in' : 'Registered'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
