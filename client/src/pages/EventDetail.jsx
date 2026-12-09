import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  getEvent,
  listSponsors,
  listExhibitors,
  listAnnouncements,
  registerForEvent,
  applySponsor,
  applyExhibitor,
} from '../api/events';
import { useAuth } from '../context/AuthContext.jsx';
import { getCategoryLabel } from '../constants/eventCategories';
import Loader from '../components/Loader.jsx';
import EventBanner from '../components/EventBanner.jsx';

function SponsorForm({ eventId, onDone }) {
  const [form, setForm] = useState({ name: '', contactEmail: '', tier: 'Silver', logo: '' });
  const [status, setStatus] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    await applySponsor(eventId, form);
    setStatus('Application submitted — pending organizer approval.');
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="space-y-2 mt-3 bg-stone-50 p-4 rounded-lg">
      <input required placeholder="Company name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm" />
      <input required type="email" placeholder="Contact email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm" />
      <select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm">
        <option>Platinum</option>
        <option>Gold</option>
        <option>Silver</option>
      </select>
      <button className="bg-gold text-white rounded px-3 py-2 text-sm font-medium">Apply as sponsor</button>
      {status && <p className="text-green-600 text-sm">{status}</p>}
    </form>
  );
}

function ExhibitorForm({ eventId, onDone }) {
  const [form, setForm] = useState({ name: '', contactEmail: '', description: '' });
  const [status, setStatus] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    await applyExhibitor(eventId, form);
    setStatus('Application submitted — pending organizer approval.');
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="space-y-2 mt-3 bg-stone-50 p-4 rounded-lg">
      <input required placeholder="Company/booth name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm" />
      <input required type="email" placeholder="Contact email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm" />
      <textarea placeholder="What will you exhibit?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border border-stone-300 rounded px-3 py-2 text-sm" />
      <button className="bg-gold text-white rounded px-3 py-2 text-sm font-medium">Apply as exhibitor</button>
      {status && <p className="text-green-600 text-sm">{status}</p>}
    </form>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [sponsors, setSponsors] = useState([]);
  const [exhibitors, setExhibitors] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [ticketType, setTicketType] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [showSponsorForm, setShowSponsorForm] = useState(false);
  const [showExhibitorForm, setShowExhibitorForm] = useState(false);

  const load = () => {
    getEvent(id).then(setEvent);
    listSponsors(id).then(setSponsors);
    listExhibitors(id).then(setExhibitors);
    listAnnouncements(id).then(setAnnouncements);
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage('');
    if (!user) return navigate('/login');
    try {
      await registerForEvent(id, { ticketType, quantity: Number(quantity) });
      setMessage('Registered! Check "My Tickets" for your QR code.');
      load();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Registration failed');
    }
  };

  if (!event) return <Loader />;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-10">
      <div>
        <div className="h-64 sm:h-72 rounded-xl overflow-hidden mb-4">
          <EventBanner event={event} size="lg" />
        </div>
        <span className="inline-block text-xs font-medium text-gold-dark bg-gold/10 px-2 py-0.5 rounded-full mb-2">
          {getCategoryLabel(event.category)}
        </span>
        <h1 className="text-3xl font-bold text-ink">{event.title}</h1>
        <p className="text-stone-500 mt-1">
          {new Date(event.date).toLocaleDateString()} at {event.time} • {event.venue}
        </p>
        <p className="text-stone-700 mt-4 whitespace-pre-line">{event.description}</p>
        {event.category === 'other' && event.otherCategoryDetail && (
          <p className="text-stone-600 mt-2 italic">{event.otherCategoryDetail}</p>
        )}
        {user?.role === 'attendee' && (
          <Link
            to={`/support/new?event=${event._id}&title=${encodeURIComponent(event.title)}`}
            className="inline-flex items-center gap-2 mt-5 px-4 py-2 text-sm border border-gold/50 text-gold-dark rounded-lg hover:bg-gold/10 transition-colors"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            Contact organizer
          </Link>
        )}
      </div>

      {/* Ticket registration */}
      <section>
        <h2 className="text-xl font-semibold text-ink mb-3">Register</h2>
        {event.ticketTypes?.length === 0 ? (
          <p className="text-stone-500">No tickets configured for this event yet.</p>
        ) : (
          <form onSubmit={handleRegister} className="flex flex-wrap items-end gap-3">
            <select
              required
              value={ticketType}
              onChange={(e) => setTicketType(e.target.value)}
              className="border border-stone-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="">Select ticket type</option>
              {event.ticketTypes.map((t) => (
                <option key={t.name} value={t.name} disabled={t.sold >= t.quantity}>
                  {t.name} — ₹{t.price} ({Math.max(t.quantity - t.sold, 0)} left)
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-20 border border-stone-300 rounded-lg px-3 py-2 text-sm"
            />
            <button className="bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gold-dark">
              {user ? 'Register' : 'Log in to register'}
            </button>
          </form>
        )}
        {message && <p className="text-sm mt-2 text-stone-700">{message}</p>}
      </section>

      {/* Agenda */}
      {event.agenda?.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">Agenda</h2>
          <ul className="space-y-2">
            {event.agenda.map((item) => (
              <li key={item._id} className="border border-stone-200 rounded-lg p-3">
                <p className="font-medium text-ink">{item.sessionTitle}</p>
                <p className="text-sm text-stone-500">
                  {item.startTime}–{item.endTime} {item.speaker && `• ${item.speaker}`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sponsors */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-ink">Sponsors</h2>
          <button onClick={() => setShowSponsorForm((s) => !s)} className="text-sm text-gold-dark font-medium">
            {showSponsorForm ? 'Cancel' : 'Become a sponsor'}
          </button>
        </div>
        {sponsors.length > 0 && (
          <ul className="flex flex-wrap gap-2 mt-3">
            {sponsors.map((s) => (
              <li key={s._id} className="border border-stone-200 rounded-full px-3 py-1 text-sm">
                {s.name} <span className="text-stone-400">({s.tier})</span>
              </li>
            ))}
          </ul>
        )}
        {showSponsorForm && <SponsorForm eventId={id} onDone={() => setShowSponsorForm(false)} />}
      </section>

      {/* Exhibitors */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-ink">Exhibitors</h2>
          <button onClick={() => setShowExhibitorForm((s) => !s)} className="text-sm text-gold-dark font-medium">
            {showExhibitorForm ? 'Cancel' : 'Apply as exhibitor'}
          </button>
        </div>
        {exhibitors.length > 0 && (
          <ul className="flex flex-wrap gap-2 mt-3">
            {exhibitors.map((ex) => (
              <li key={ex._id} className="border border-stone-200 rounded-full px-3 py-1 text-sm">
                {ex.name} {ex.boothNumber && <span className="text-stone-400">(Booth {ex.boothNumber})</span>}
              </li>
            ))}
          </ul>
        )}
        {showExhibitorForm && <ExhibitorForm eventId={id} onDone={() => setShowExhibitorForm(false)} />}
      </section>

      {/* Announcements */}
      {announcements.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">Announcements</h2>
          <ul className="space-y-2">
            {announcements.map((a) => (
              <li key={a._id} className="border border-stone-200 rounded-lg p-3">
                <p className="text-sm text-stone-700">{a.message}</p>
                <p className="text-xs text-stone-400 mt-1">
                  {a.author?.name} • {new Date(a.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
