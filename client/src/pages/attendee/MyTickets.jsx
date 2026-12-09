import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { myRegistrations } from '../../api/events';
import Loader from '../../components/Loader.jsx';
import EventBanner from '../../components/EventBanner.jsx';
import TicketModal from '../../components/TicketModal.jsx';

const rupees = (n) => (n === 0 ? 'Free' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All' },
];

export default function MyTickets() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming');
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    myRegistrations()
      .then(setRegistrations)
      .finally(() => setLoading(false));
  }, []);

  // ?ticket=<id> opens that ticket's details (deep-linkable).
  const openId = params.get('ticket');
  const openTicket = registrations.find((r) => r._id === openId);
  const open = (id) => setParams(id ? { ticket: id } : {}, { replace: !id });

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const isUpcoming = (r) => r.event?.date && new Date(r.event.date) >= startOfToday;

  // Newest purchases first (the API already sorts this way); the latest is highlighted.
  const latest = registrations.find((r) => r.status === 'confirmed');
  const shown = useMemo(
    () =>
      registrations.filter((r) => (tab === 'all' ? true : tab === 'upcoming' ? isUpcoming(r) : !isUpcoming(r))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [registrations, tab]
  );

  if (loading) return <Loader label="Loading your tickets" />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-3xl font-serif tracking-wide text-ink">My Tickets</h1>
      <p className="text-sm text-stone-500 mt-1 mb-6">Your booked events and QR tickets.</p>

      {registrations.length === 0 ? (
        <div className="text-center bg-white border border-dashed border-stone-300 rounded-xl p-10">
          <p className="font-serif text-xl text-ink">No tickets yet</p>
          <p className="text-sm text-stone-500 mt-1">Find something you'll love and book your first event.</p>
          <Link to="/" className="inline-block mt-4 px-5 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark">
            Browse events
          </Link>
        </div>
      ) : (
        <>
          {latest && (
            <section className="mb-8">
              <p className="text-[11px] uppercase tracking-[0.25em] text-gold mb-2">Recently purchased</p>
              <div className="flex flex-col sm:flex-row bg-white border border-gold/30 rounded-2xl overflow-hidden shadow-sm">
                <div className="sm:w-64 h-36 sm:h-auto flex-shrink-0">
                  <EventBanner event={latest.event || {}} size="sm" />
                </div>
                <div className="flex-1 p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                  <div className="flex-1 min-w-0">
                    <h2 className="font-serif text-2xl text-ink leading-tight">{latest.event?.title}</h2>
                    <p className="text-sm text-stone-500 mt-1">
                      {latest.event?.date && new Date(latest.event.date).toLocaleDateString([], { dateStyle: 'medium' })} ·{' '}
                      {latest.event?.time} · {latest.event?.venue}
                    </p>
                    <p className="text-sm text-stone-700 mt-2">
                      {latest.ticketType} × {latest.quantity} · {rupees(latest.payment?.amount ?? latest.totalPrice)}
                      <span className="text-stone-400"> · booked {new Date(latest.createdAt).toLocaleDateString()}</span>
                    </p>
                    <button
                      onClick={() => open(latest._id)}
                      className="mt-4 px-5 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark transition-colors"
                    >
                      View ticket details
                    </button>
                  </div>
                  {latest.qrCode && (
                    <button onClick={() => open(latest._id)} className="p-2 bg-white border border-stone-200 rounded-xl hover:shadow-md transition-shadow" aria-label="View ticket">
                      <img src={latest.qrCode} alt="Ticket QR code" className="w-28 h-28" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          <div className="flex gap-1 mb-4 bg-white border border-stone-200 rounded-lg p-1 w-fit">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-1.5 text-sm rounded-md transition-colors ${tab === t.id ? 'bg-gold text-cream' : 'text-stone-600 hover:bg-gold/10'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="text-sm text-stone-500 py-6">No {tab} tickets.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {shown.map((r) => (
                <div key={r._id} className="flex bg-white border border-stone-200 rounded-xl overflow-hidden hover:border-gold/50 transition-colors">
                  <div className="flex-1 p-4 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          r.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {r.status}
                      </span>
                      {r._id === latest?._id && <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-gold/10 text-gold-dark">New</span>}
                    </div>
                    <Link to={`/events/${r.event?._id}`} className="font-semibold text-ink hover:text-gold-dark line-clamp-1">
                      {r.event?.title || 'Event removed'}
                    </Link>
                    <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                      {r.event?.date && new Date(r.event.date).toLocaleDateString()} · {r.event?.time} · {r.event?.venue}
                    </p>
                    <p className="text-sm text-stone-700 mt-2">
                      {r.ticketType} × {r.quantity} — {rupees(r.payment?.amount ?? r.totalPrice)}
                    </p>
                    {r.status === 'cancelled' && r.refund?.amount > 0 && (
                      <p className="text-xs text-emerald-700 mt-0.5">Refunded {rupees(r.refund.amount)}</p>
                    )}
                    <button onClick={() => open(r._id)} className="mt-3 text-sm font-medium text-gold-dark hover:underline">
                      View ticket →
                    </button>
                  </div>
                  {r.qrCode && (
                    <button
                      onClick={() => open(r._id)}
                      aria-label="View ticket"
                      className="w-28 flex-shrink-0 flex items-center justify-center border-l-2 border-dashed border-stone-200 bg-beige/40 hover:bg-beige"
                    >
                      <img src={r.qrCode} alt="" className={`w-20 h-20 ${r.status === 'cancelled' ? 'opacity-25 grayscale' : ''}`} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {openTicket && (
        <TicketModal
          ticket={openTicket}
          onClose={() => open(null)}
          onUpdated={(updated) => setRegistrations((list) => list.map((r) => (r._id === updated._id ? updated : r)))}
        />
      )}
    </div>
  );
}
