import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { myRegistrations, listEvents, listNotifications } from '../../api/events';
import { assetUrl } from '../../api/client';
import EventCard from '../../components/EventCard.jsx';

function StatTile({ label, value }) {
  return (
    <div className="border border-stone-200 rounded-xl p-4 bg-cream">
      <p className="text-2xl font-serif text-ink">{value}</p>
      <p className="text-xs text-stone-500 uppercase tracking-wide mt-1">{label}</p>
    </div>
  );
}

function EmptyCard({ message, ctaTo, ctaLabel }) {
  return (
    <div className="border border-dashed border-gold/40 rounded-xl p-8 text-center">
      <p className="text-stone-500 mb-3">{message}</p>
      {ctaTo && (
        <Link to={ctaTo} className="inline-block bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark transition-colors">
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
    <div className="flex flex-col sm:flex-row bg-cream border border-gold/30 rounded-xl overflow-hidden shadow-sm">
      <div className="sm:w-44 h-40 sm:h-auto flex-shrink-0 bg-gold/10">
        {event.bannerImage ? (
          <img src={assetUrl(event.bannerImage)} alt={event.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gold/60 text-sm">No image</div>
        )}
      </div>

      <div className="flex-1 p-5">
        <span className="inline-block text-xs font-medium uppercase tracking-wide text-gold bg-gold/10 px-2 py-0.5 rounded-full mb-2">
          {registration.ticketType}
        </span>
        <h3 className="font-serif text-xl text-ink">{event.title}</h3>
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

        <Link to={`/events/${event._id}`} className="inline-block mt-4 text-sm text-gold-dark font-medium hover:underline">
          View event details →
        </Link>
      </div>

      {registration.qrCode && (
        <div className="flex items-center justify-center p-5 border-t sm:border-t-0 sm:border-l border-dashed border-gold/40 bg-white">
          <img src={registration.qrCode} alt="Ticket QR code" className="w-24 h-24" />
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
      className="flex items-center justify-between border border-stone-200 rounded-lg px-4 py-3 hover:border-gold/50 hover:bg-gold/5 transition-colors"
    >
      <div>
        <p className="font-medium text-ink">{event.title}</p>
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

  if (loading) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="font-script text-gold text-xl mb-1">Attendee Dashboard</p>
          <h1 className="text-3xl font-serif text-ink">Welcome back, {firstName}</h1>
          <p className="text-stone-500 mt-1">Here's what's happening with your events.</p>
        </div>
        <img src="/attendee.jpg" alt="" className="w-14 h-14 rounded-full object-cover border-2 border-gold-light" />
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
                <Link to="/my-tickets" className="text-sm text-gold-dark font-medium hover:underline">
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
              <Link to="/" className="text-sm text-gold-dark font-medium hover:underline">
                See more
              </Link>
            </div>
            {recommended.length === 0 ? (
              <p className="text-stone-500 text-sm">You're all caught up — no new events to recommend right now.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {recommended.map((event) => (
                  <EventCard key={event._id} event={event} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <div className="border border-stone-200 rounded-xl p-5 bg-cream">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-ink">Notifications</h3>
              <Link to="/notifications" className="text-xs text-gold-dark font-medium hover:underline">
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
                    className={`text-sm rounded-lg px-3 py-2 ${n.read ? 'text-stone-500' : 'text-ink bg-gold/10'}`}
                  >
                    {n.message}
                    <p className="text-xs text-stone-400 mt-1">{new Date(n.createdAt).toLocaleDateString()}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-stone-200 rounded-xl p-5">
            <h3 className="font-semibold text-ink mb-3">Quick links</h3>
            <div className="flex flex-col gap-2 text-sm">
              <Link to="/my-tickets" className="text-gold-dark font-medium hover:underline">
                My tickets
              </Link>
              <Link to="/notifications" className="text-gold-dark font-medium hover:underline">
                Notifications
              </Link>
              <Link to="/settings" className="text-gold-dark font-medium hover:underline">
                Settings
              </Link>
              <Link to="/" className="text-gold-dark font-medium hover:underline">
                Browse all events
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
