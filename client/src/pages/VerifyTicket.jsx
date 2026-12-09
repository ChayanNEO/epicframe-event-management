import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { verifyTicket } from '../api/events';
import Loader from '../components/Loader.jsx';
import EventBanner from '../components/EventBanner.jsx';

// Public page a ticket's QR code opens. The server checks the link's signature, so only
// genuine EpicFrame tickets show details here.
export default function VerifyTicket() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    verifyTicket(id, params.get('sig'))
      .then((data) => setState({ data }))
      .catch(() => setState({ invalid: true }));
  }, [id, params]);

  if (state.loading) return <Loader label="Verifying ticket" />;

  if (state.invalid) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <StatusIcon ok={false} />
        <h1 className="mt-4 text-2xl font-serif font-semibold text-ink">Ticket not recognised</h1>
        <p className="text-sm text-stone-500 mt-2">
          This QR code isn’t a valid EpicFrame ticket, or the ticket no longer exists. Ask the attendee to open the ticket from
          their My Tickets page.
        </p>
        <Link to="/" className="inline-block mt-6 text-sm text-gold-dark hover:underline">
          Go to EpicFrame
        </Link>
      </div>
    );
  }

  const t = state.data;
  const event = t.event || {};
  const date = event.date ? new Date(event.date) : null;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div
        className={`flex items-center gap-3 rounded-xl px-4 py-3 mb-4 ${
          t.valid ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200'
        }`}
      >
        <StatusIcon ok={t.valid} small />
        <div>
          <p className={`font-semibold ${t.valid ? 'text-emerald-800' : 'text-red-700'}`}>
            {t.valid ? 'Valid ticket' : `Ticket ${t.status}`}
          </p>
          <p className="text-xs text-stone-600">
            {t.valid ? (t.checkedIn ? 'Already checked in' : 'Verified by EpicFrame') : 'This ticket can’t be used for entry'}
          </p>
        </div>
        <span className="ml-auto font-mono text-sm text-ink">{t.ticketCode}</span>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="h-36">
          <EventBanner event={event} size="md" />
        </div>
        <dl className="p-5 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <Item label="Event" value={event.title} wide />
          <Item label="Date" value={date ? date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
          <Item label="Time" value={event.time || '—'} />
          <Item label="Venue" value={event.venue || '—'} wide />
          <Item label="Ticket holder" value={t.attendeeName} />
          <Item label="Attendees on ticket" value={<span className="text-lg font-semibold">{t.quantity}</span>} />
          <Item label="Ticket type" value={t.ticketType} />
          <Item label="Booked on" value={new Date(t.bookedAt).toLocaleDateString([], { dateStyle: 'medium' })} />
        </dl>
      </div>
    </div>
  );
}

function Item({ label, value, wide }) {
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <dt className="text-[11px] uppercase tracking-wider text-stone-500">{label}</dt>
      <dd className="text-ink mt-0.5 break-words">{value}</dd>
    </div>
  );
}

function StatusIcon({ ok, small }) {
  const size = small ? 'w-9 h-9' : 'w-16 h-16 mx-auto';
  return (
    <div className={`${size} rounded-full flex items-center justify-center flex-shrink-0 ${ok ? 'bg-emerald-500' : 'bg-red-500'}`}>
      <svg viewBox="0 0 24 24" className="w-1/2 h-1/2" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ok ? 'M5 12l5 5L20 7' : 'M6 6l12 12M18 6L6 18'} />
      </svg>
    </div>
  );
}
