import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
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
import PaymentModal from '../components/PaymentModal.jsx';
import TicketModal from '../components/TicketModal.jsx';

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
  const { user, openAuth } = useAuth();

  const [event, setEvent] = useState(null);
  const [sponsors, setSponsors] = useState([]);
  const [exhibitors, setExhibitors] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [ticketType, setTicketType] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [starting, setStarting] = useState(false);
  const [order, setOrder] = useState(null); // unpaid order shown in the payment pop-up
  const [viewTicket, setViewTicket] = useState(null);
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

  // Register = start checkout: the server holds the seats and returns an unpaid order,
  // which the payment pop-up then pays. The ticket + QR exist only after payment.
  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage('');
    if (!user) return openAuth('login');
    if (!ticketType) return setMessage('Choose a ticket type first.');
    setStarting(true);
    try {
      setOrder(await registerForEvent(id, { ticketType, quantity: Number(quantity) }));
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not start registration');
    } finally {
      setStarting(false);
    }
  };

  const handlePaymentClosed = (ticket, opts) => {
    setOrder(null);
    if (ticket) {
      setMessage('success');
      load();
      if (opts?.viewTicket) setViewTicket(ticket);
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
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Ticket type">
              {event.ticketTypes.map((t) => {
                const left = Math.max(t.quantity - t.sold, 0);
                const soldOut = left === 0;
                const selected = ticketType === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={soldOut}
                    onClick={() => {
                      setTicketType(t.name);
                      setQuantity((q) => Math.min(Math.max(1, Number(q) || 1), Math.min(left, 20)));
                      setMessage('');
                    }}
                    className={`text-left rounded-xl border-2 p-4 transition-all ${
                      soldOut
                        ? 'border-stone-200 bg-stone-50 opacity-60 cursor-not-allowed'
                        : selected
                          ? 'border-gold bg-gold/5 shadow-sm'
                          : 'border-stone-200 bg-white hover:border-gold/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-ink">{t.name}</span>
                      <span className={`w-4 h-4 mt-0.5 rounded-full border-2 flex-shrink-0 ${selected ? 'border-gold bg-gold ring-2 ring-inset ring-white' : 'border-stone-300'}`} />
                    </div>
                    <p className="text-xl font-semibold text-ink mt-1">{t.price === 0 ? 'Free' : `₹${t.price.toLocaleString('en-IN')}`}</p>
                    <p className={`text-xs mt-1 ${soldOut ? 'text-red-600' : left <= 10 ? 'text-amber-700' : 'text-stone-500'}`}>
                      {soldOut ? 'Sold out' : left <= 10 ? `Only ${left} left` : `${left} available`}
                    </p>
                  </button>
                );
              })}
            </div>

            {(() => {
              const selectedType = event.ticketTypes.find((t) => t.name === ticketType);
              const maxQty = selectedType ? Math.min(Math.max(selectedType.quantity - selectedType.sold, 0), 20) : 20;
              const qty = Number(quantity) || 1;
              const total = selectedType ? selectedType.price * qty : 0;
              return (
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-stone-200 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-stone-600">Attendees</span>
                    <div className="flex items-center border border-stone-300 rounded-lg overflow-hidden">
                      <button type="button" aria-label="Fewer" disabled={qty <= 1} onClick={() => setQuantity(qty - 1)} className="w-9 h-9 text-lg text-stone-600 hover:bg-stone-100 disabled:opacity-40">
                        −
                      </button>
                      <span className="w-10 text-center font-medium" aria-live="polite">{qty}</span>
                      <button type="button" aria-label="More" disabled={qty >= maxQty} onClick={() => setQuantity(qty + 1)} className="w-9 h-9 text-lg text-stone-600 hover:bg-stone-100 disabled:opacity-40">
                        +
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 ml-auto">
                    {selectedType && (
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-stone-500">Total</p>
                        <p className="text-xl font-semibold text-ink">{total === 0 ? 'Free' : `₹${total.toLocaleString('en-IN')}`}</p>
                      </div>
                    )}
                    {user && user.role !== 'attendee' ? (
                      <p className="text-sm text-stone-500 max-w-[14rem]">Sign in with an attendee account to buy tickets.</p>
                    ) : (
                      <button
                        disabled={starting || (user && !selectedType)}
                        className="bg-gold text-white rounded-lg px-6 py-2.5 text-sm font-medium hover:bg-gold-dark disabled:opacity-50 transition-colors"
                      >
                        {!user ? 'Log in to register' : starting ? 'Please wait…' : selectedType && total === 0 ? 'Register' : 'Register & pay'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </form>
        )}
        {message === 'success' ? (
          <p className="text-sm mt-3 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            You’re all set! Your QR ticket is in{' '}
            <Link to="/my-tickets" className="font-medium underline">
              My Tickets
            </Link>
            .
          </p>
        ) : (
          message && <p className="text-sm mt-3 text-red-700">{message}</p>
        )}
        {order && <PaymentModal order={order} onClose={handlePaymentClosed} />}
        {viewTicket && <TicketModal ticket={viewTicket} onClose={() => setViewTicket(null)} />}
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
