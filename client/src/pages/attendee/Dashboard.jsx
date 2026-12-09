import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { myRegistrations, listEvents, listNotifications } from '../../api/events';
import EventCard from '../../components/EventCard.jsx';
import Loader from '../../components/Loader.jsx';
import EventBanner from '../../components/EventBanner.jsx';

function StatTile({ label, value }) {
  return (
    <div className="group border border-stone-200 rounded-xl p-4 bg-cream cursor-default transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-gold/50 hover:bg-white">
      <p className="text-2xl font-serif text-ink transition-all duration-300 origin-left group-hover:scale-110 group-hover:text-gold">{value}</p>
      <p className="text-xs text-stone-500 uppercase tracking-wide mt-1 transition-colors group-hover:text-gold-dark">{label}</p>
    </div>
  );
}

function EmptyCard({ message, ctaTo, ctaLabel }) {
  return (
    <div className="border border-dashed border-gold/40 rounded-xl p-8 text-center transition-all duration-300 hover:border-gold hover:bg-gold/5">
      <p className="text-stone-500 mb-3">{message}</p>
      {ctaTo && (
        <Link to={ctaTo} className="inline-block bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all">
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}

function TicketSpotlight({ registration }) {
  const { event } = registration;
  const date = new Date(event.date);

  return (
    <div className="group flex flex-col sm:flex-row bg-cream border border-gold/30 rounded-xl overflow-hidden shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 hover:border-gold/60">
      <div className="sm:w-44 h-40 sm:h-auto flex-shrink-0 bg-gold/10 overflow-hidden">
        <div className="w-full h-full transition-transform duration-500 group-hover:scale-110">
        <EventBanner event={event} size="sm" />
        </div>
      </div>

      <div className="flex-1 p-5">
        <span className="inline-block text-xs font-medium uppercase tracking-wide text-gold bg-gold/10 px-2 py-0.5 rounded-full mb-2">
          {registration.ticketType}
        </span>
        <h3 className="font-serif text-xl text-ink transition-colors group-hover:text-gold">{event.title}</h3>
        <p className="text-sm text-stone-500 mt-1">{event.venue}</p>

        <div className="flex gap-6 mt-4 text-sm">
          <div>
            <p className="text-stone-400 text-xs uppercase tracking-wide">Date</p>
            <p className="text-ink font-medium">
              {date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          </div>
          <div>
            <p className="text-stone-400 text-xs uppercase tracking-wide">Time</p>
            <p className="text-ink font-medium">{event.time}</p>
          </div>
          <div>
            <p className="text-stone-400 text-xs uppercase tracking-wide">Qty</p>
            <p className="text-ink font-medium">x{registration.quantity}</p>
          </div>
        </div>

        <Link to={`/events/${event._id}`} className="group/link inline-flex items-center gap-1 mt-4 text-sm text-gold-dark font-medium hover:text-gold transition-colors">
          View event details <span className="transition-transform group-hover/link:translate-x-1">→</span>
        </Link>
      </div>

      {registration.qrCode && (
        <div className="flex items-center justify-center p-5 border-t sm:border-t-0 sm:border-l border-dashed border-gold/40 bg-white">
          <img src={registration.qrCode} alt="Ticket QR code" className="w-24 h-24 transition-transform duration-300 hover:scale-125" />
        </div>
      )}
    </div>
  );
}

function TicketRow({ registration }) {
  const { event } = registration;
  return (
    <Link
      to={`/events/${event._id}`}
      className="group flex items-center justify-between border border-stone-200 rounded-lg px-4 py-3 hover:border-gold/50 hover:bg-gold/5 hover:translate-x-1 hover:shadow-md transition-all duration-200"
    >
      <div>
        <p className="font-medium text-ink transition-colors group-hover:text-gold">{event.title}</p>
        <p className="text-xs text-stone-500">
          {new Date(event.date).toLocaleDateString()} • {event.venue}
        </p>
      </div>
      <span className="text-xs text-gold-dark font-medium whitespace-nowrap">
        {registration.ticketType} x{registration.quantity}
      </span>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [events, setEvents] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([myRegistrations(), listEvents(), listNotifications()])
      .then(([regs, evs, notifs]) => {
        setRegistrations(regs);
        setEvents(evs);
        setNotifications(notifs);
      })
      .finally(() => setLoading(false));
  }, []);

  const [now] = useState(() => new Date());

  const confirmedUpcoming = useMemo(() => {
    return registrations
      .filter((r) => r.status === 'confirmed' && r.event && new Date(r.event.date) >= now)
      .sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
  }, [registrations, now]);

  const nextTicket = confirmedUpcoming[0];
  const otherTickets = confirmedUpcoming.slice(1, 4);

  const registeredEventIds = useMemo(
    () => new Set(registrations.map((r) => r.event?._id).filter(Boolean)),
    [registrations]
  );

  const recommended = useMemo(() => {
    return events
      .filter((e) => !registeredEventIds.has(e._id) && new Date(e.date) >= now)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 4);
  }, [events, registeredEventIds, now]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const recentNotifications = notifications.slice(0, 5);

  if (loading) return <Loader />;

  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="font-script text-gold text-xl mb-1">Attendee Dashboard</p>
          <h1 className="text-3xl font-serif text-ink">Welcome back, {firstName}</h1>
          <p className="text-stone-500 mt-1">Here's what's happening with your events.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <StatTile label="Upcoming events" value={confirmedUpcoming.length} />
        <StatTile label="Tickets booked" value={registrations.filter((r) => r.status === 'confirmed').length} />
        <StatTile label="Unread notifications" value={unreadCount} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-10">
          <section>
            <h2 className="text-xl font-serif text-ink mb-4">Your next ticket</h2>
            {nextTicket ? (
              <TicketSpotlight registration={nextTicket} />
            ) : (
              <EmptyCard
                message="You don't have any upcoming tickets yet."
                ctaTo="/"
                ctaLabel="Browse events"
              />
            )}
          </section>

          {otherTickets.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-serif text-ink">More upcoming tickets</h2>
                <Link to="/my-tickets" className="text-sm text-gold-dark font-medium hover:text-gold hover:underline underline-offset-4 transition-colors">
                  See all
                </Link>
              </div>
              <div className="space-y-3">
                {otherTickets.map((r) => (
                  <TicketRow key={r._id} registration={r} />
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-serif text-ink">Discover more events</h2>
                <p className="text-sm text-stone-500">Events you haven't registered for yet.</p>
              </div>
              <Link to="/" className="text-sm text-gold-dark font-medium hover:text-gold hover:underline underline-offset-4 transition-colors">
                See more
              </Link>
            </div>
            {recommended.length === 0 ? (
              <p className="text-stone-500 text-sm">You're all caught up — no new events to recommend right now.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {recommended.map((event) => (
                  <div key={event._id} className="rounded-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                    <EventCard event={event} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <div className="border border-stone-200 rounded-xl p-5 bg-cream transition-all duration-300 hover:shadow-lg hover:border-gold/40">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-ink">Notifications</h3>
              <Link to="/notifications" className="text-xs text-gold-dark font-medium hover:text-gold hover:underline underline-offset-4 transition-colors">
                See all
              </Link>
            </div>
            {recentNotifications.length === 0 ? (
              <p className="text-sm text-stone-500">No notifications yet.</p>
            ) : (
              <ul className="space-y-2">
                {recentNotifications.map((n) => (
                  <li
                    key={n._id}
                    className={`text-sm rounded-lg px-3 py-2 cursor-default transition-all duration-200 hover:translate-x-1 hover:bg-gold/15 ${n.read ? 'text-stone-500 hover:text-ink' : 'text-ink bg-gold/10'}`}
                  >
                    {n.message}
                    <p className="text-xs text-stone-400 mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-stone-200 rounded-xl p-5 transition-all duration-300 hover:shadow-lg hover:border-gold/40">
            <h3 className="font-semibold text-ink mb-3">Quick links</h3>
            <div className="flex flex-col gap-1 text-sm">
              <Link to="/my-tickets" className="group/q flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-gold-dark font-medium hover:bg-gold/10 hover:text-gold hover:pl-3 transition-all duration-200">
                My tickets
                <span className="opacity-0 -translate-x-1 transition-all group-hover/q:opacity-100 group-hover/q:translate-x-0">→</span>
              </Link>
              <Link to="/notifications" className="group/q flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-gold-dark font-medium hover:bg-gold/10 hover:text-gold hover:pl-3 transition-all duration-200">
                Notifications
                <span className="opacity-0 -translate-x-1 transition-all group-hover/q:opacity-100 group-hover/q:translate-x-0">→</span>
              </Link>
              <Link to="/settings" className="group/q flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-gold-dark font-medium hover:bg-gold/10 hover:text-gold hover:pl-3 transition-all duration-200">
                Settings
                <span className="opacity-0 -translate-x-1 transition-all group-hover/q:opacity-100 group-hover/q:translate-x-0">→</span>
              </Link>
              <Link to="/" className="group/q flex items-center justify-between rounded-lg px-2 py-1.5 -mx-2 text-gold-dark font-medium hover:bg-gold/10 hover:text-gold hover:pl-3 transition-all duration-200">
                Browse all events
                <span className="opacity-0 -translate-x-1 transition-all group-hover/q:opacity-100 group-hover/q:translate-x-0">→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
