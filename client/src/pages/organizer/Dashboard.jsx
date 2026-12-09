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
import Loader from '../../components/Loader.jsx';
import EventBanner from '../../components/EventBanner.jsx';

const COLORS = ['#3450c9', '#7b90e0', '#1c2340', '#c9a227', '#5b6b96'];

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const capacityOf = (event) => event.ticketTypes.reduce((s, t) => s + t.quantity, 0);
const soldOf = (event) => event.ticketTypes.reduce((s, t) => s + t.sold, 0);

const cardHover = 'transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-gold/50';
const panelHover = 'transition-all duration-300 hover:shadow-lg hover:border-gold/40';

function StatCard({ label, value }) {
  return (
    <div className={`group border border-stone-200 rounded-xl p-4 bg-cream cursor-default ${cardHover} hover:bg-white`}>
      <p className="text-2xl font-serif text-ink transition-all duration-300 origin-left group-hover:scale-110 group-hover:text-gold">{value}</p>
      <p className="text-xs text-stone-500 uppercase tracking-wide mt-1 transition-colors group-hover:text-gold-dark">{label}</p>
    </div>
  );
}

function ProgressBar({ value, max, label }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-stone-500 mb-1">
        <span>{label}</span>
        <span className="font-medium text-stone-700">
          {value}/{max || 0} · {pct}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
        <div className="h-full rounded-full bg-gold transition-all duration-700 group-hover:bg-gold-dark" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// Organizer counterpart of the attendee "next ticket" card: the soonest upcoming event and how it's selling.
function NextEventSpotlight({ event, registrations }) {
  const date = new Date(event.date);
  const days = Math.ceil((date.setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  const attendees = registrations.reduce((s, r) => s + r.quantity, 0);
  const checkedIn = registrations.filter((r) => r.checkedIn).reduce((s, r) => s + r.quantity, 0);
  const revenue = registrations.reduce((s, r) => s + r.totalPrice, 0);

  return (
    <div className="group flex flex-col sm:flex-row bg-cream border border-gold/30 rounded-xl overflow-hidden shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/60">
      <div className="sm:w-44 h-40 sm:h-auto flex-shrink-0 bg-gold/10 overflow-hidden relative">
        <div className="w-full h-full transition-transform duration-500 group-hover:scale-110">
          <EventBanner event={event} size="sm" />
        </div>
        <span className="absolute top-2 left-2 text-[11px] font-semibold uppercase tracking-wide bg-white/90 text-gold-dark px-2 py-0.5 rounded-full shadow-sm">
          {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}
        </span>
      </div>

      <div className="flex-1 p-5 space-y-4">
        <div>
          <span className={`inline-block text-xs font-medium uppercase tracking-wide px-2 py-0.5 rounded-full mb-2 ${event.status === 'published' ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-slate-600'}`}>
            {event.status}
          </span>
          <h3 className="font-serif text-xl text-ink transition-colors group-hover:text-gold">{event.title}</h3>
          <p className="text-sm text-stone-500 mt-1">
            {new Date(event.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })} at {event.time} • {event.venue}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-sm">
          {[
            ['Attendees', attendees],
            ['Checked in', checkedIn],
            ['Revenue', inr(revenue)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-white border border-stone-200 px-3 py-2 transition-colors hover:border-gold/50 hover:bg-gold/5">
              <p className="text-stone-400 text-[11px] uppercase tracking-wide">{k}</p>
              <p className="text-ink font-semibold">{v}</p>
            </div>
          ))}
        </div>

        <ProgressBar label="Tickets sold" value={soldOf(event)} max={capacityOf(event)} />

        <div className="flex flex-wrap gap-2 pt-1">
          <Link to={`/organizer/events/${event._id}/edit`} className="px-3 py-1.5 text-sm rounded-lg bg-gold text-white hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 transition-all">
            Manage event
          </Link>
          <Link to={`/organizer/events/${event._id}/announcements`} className="px-3 py-1.5 text-sm rounded-lg border border-gold/40 text-gold-dark hover:bg-gold/10 hover:border-gold transition-colors">
            Post an update
          </Link>
          <Link to={`/organizer/events/${event._id}/analytics`} className="group/link inline-flex items-center gap-1 px-2 py-1.5 text-sm text-gold-dark font-medium hover:text-gold transition-colors">
            Analytics <span className="transition-transform group-hover/link:translate-x-1">→</span>
          </Link>
        </div>
      </div>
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

  const [now] = useState(() => new Date());
  const upcomingEvents = useMemo(
    () => events.filter((e) => new Date(e.date) >= new Date(now.toDateString())).sort((a, b) => new Date(a.date) - new Date(b.date)),
    [events, now]
  );
  const nextEvent = upcomingEvents[0];
  const drafts = events.filter((e) => e.status !== 'published');
  const nearlySoldOut = upcomingEvents.filter((e) => capacityOf(e) > 0 && soldOf(e) / capacityOf(e) >= 0.8);

  if (loading) return <Loader />;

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
          className="self-start sm:self-auto bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap"
        >
          + New event
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
        <StatCard label="Total events" value={events.length} />
        <StatCard label="Registrations" value={totalRegistrations} />
        <StatCard label="Checked-in" value={checkedInCount} />
        <StatCard label="Tickets sold" value={ticketsSold} />
        <StatCard label="Revenue" value={inr(totalRevenue)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        <section className="lg:col-span-2">
          <h2 className="text-xl font-serif text-ink mb-4">Your next event</h2>
          {nextEvent ? (
            <NextEventSpotlight event={nextEvent} registrations={confirmed.filter((r) => r.event._id === nextEvent._id)} />
          ) : (
            <div className="border border-dashed border-gold/40 rounded-xl p-8 text-center transition-all duration-300 hover:border-gold hover:bg-gold/5">
              <p className="text-stone-500 mb-3">{events.length ? 'None of your events are coming up.' : "You haven't created any events yet."}</p>
              <Link to="/organizer/events/new" className="inline-block bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 transition-all">
                Plan a new event
              </Link>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <div className={`border border-stone-200 rounded-xl p-5 bg-cream ${panelHover}`}>
            <h3 className="font-semibold text-ink mb-3">Needs your attention</h3>
            {drafts.length === 0 && nearlySoldOut.length === 0 ? (
              <p className="text-sm text-stone-500">All caught up — nothing waiting on you.</p>
            ) : (
              <ul className="space-y-2">
                {drafts.slice(0, 3).map((e) => (
                  <li key={e._id}>
                    <Link to={`/organizer/events/${e._id}/edit`} className="block text-sm rounded-lg px-3 py-2 bg-amber-50 text-amber-900 transition-all duration-200 hover:translate-x-1 hover:bg-amber-100">
                      <span className="font-medium">Draft:</span> {e.title}
                      <span className="block text-xs text-amber-700 mt-0.5">Not visible to attendees until published</span>
                    </Link>
                  </li>
                ))}
                {nearlySoldOut.slice(0, 3).map((e) => (
                  <li key={e._id}>
                    <Link to={`/organizer/events/${e._id}/edit`} className="block text-sm rounded-lg px-3 py-2 bg-gold/10 text-ink transition-all duration-200 hover:translate-x-1 hover:bg-gold/15">
                      <span className="font-medium">Almost sold out:</span> {e.title}
                      <span className="block text-xs text-stone-500 mt-0.5">
                        {soldOf(e)}/{capacityOf(e)} tickets sold — add more?
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={`border border-stone-200 rounded-xl p-5 ${panelHover}`}>
            <h3 className="font-semibold text-ink mb-3">Quick links</h3>
            <div className="flex flex-col gap-1 text-sm">
              {[
                ['/organizer/events/new', 'Create a new event'],
                ['/support', 'Support inbox'],
                ['/notifications', 'Notifications'],
                ['/settings', 'Settings'],
                ['/profile', 'My profile'],
              ].map(([to, label]) => (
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

      <section className="mb-10">
        <h2 className="text-xl font-serif text-ink mb-4">Your events</h2>
        {events.length === 0 ? (
          <p className="text-stone-500 text-sm">Events you create will be listed here.</p>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event._id}
                className="group border border-stone-200 rounded-xl p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between transition-all duration-200 hover:border-gold/50 hover:bg-gold/5 hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="min-w-0 md:flex-1">
                  <Link to={`/events/${event._id}`} className="font-semibold text-ink group-hover:text-gold hover:underline underline-offset-4 transition-colors">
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
                  <div className="mt-3 max-w-xs">
                    <ProgressBar label="Tickets sold" value={soldOf(event)} max={capacityOf(event)} />
                  </div>
                </div>
                <div className="flex gap-x-3 gap-y-1 text-sm flex-wrap md:justify-end md:shrink-0 md:max-w-[50%]">
                  <Link to={`/organizer/events/${event._id}/edit`} className="px-2 py-1 -mx-1 rounded-md text-gold-dark font-medium hover:text-gold hover:bg-gold/10 transition-colors">
                    Edit
                  </Link>
                  <Link to={`/organizer/events/${event._id}/analytics`} className="px-2 py-1 -mx-1 rounded-md text-gold-dark font-medium hover:text-gold hover:bg-gold/10 transition-colors">
                    Analytics
                  </Link>
                  <Link to={`/organizer/events/${event._id}/approvals`} className="px-2 py-1 -mx-1 rounded-md text-gold-dark font-medium hover:text-gold hover:bg-gold/10 transition-colors">
                    Approvals
                  </Link>
                  <Link to={`/organizer/events/${event._id}/announcements`} className="px-2 py-1 -mx-1 rounded-md text-gold-dark font-medium hover:text-gold hover:bg-gold/10 transition-colors">
                    Announcements
                  </Link>
                  <button onClick={() => handlePublishToggle(event._id)} className="px-2 py-1 -mx-1 rounded-md text-gold-dark font-medium hover:text-gold hover:bg-gold/10 transition-colors cursor-pointer">
                    {event.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button onClick={() => handleDelete(event._id)} className="px-2 py-1 -mx-1 rounded-md text-red-600 font-medium hover:text-red-800 hover:bg-red-50 transition-colors cursor-pointer">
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
            <div className={`lg:col-span-2 border border-stone-200 rounded-xl p-5 bg-cream ${panelHover}`}>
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

            <div className={`border border-stone-200 rounded-xl p-5 bg-cream ${panelHover}`}>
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
            <div className={`lg:col-span-2 border border-stone-200 rounded-xl p-5 bg-cream ${panelHover}`}>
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
                      <Tooltip formatter={(v) => inr(v)} cursor={{ fill: 'rgba(52,80,201,0.08)' }} />
                      <Bar dataKey="revenue" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className={`border border-stone-200 rounded-xl p-5 bg-cream ${panelHover}`}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-ink">Recent registrations</h2>
              </div>
              {recentRegistrations.length === 0 ? (
                <p className="text-sm text-stone-500">No registrations yet.</p>
              ) : (
                <ul className="space-y-1">
                  {recentRegistrations.map((r) => (
                    <li key={r._id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 -mx-2 cursor-default transition-all duration-200 hover:bg-gold/10 hover:translate-x-1">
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
