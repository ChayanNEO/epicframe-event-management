import { useEffect, useState } from 'react';
import { cancelTicket, getRefundQuote } from '../api/events';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import EventBanner from './EventBanner.jsx';
import { getCategoryLabel } from '../constants/eventCategories';

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const METHOD_LABEL = { card: 'Card', upi: 'UPI', netbanking: 'Net banking', free: 'Free' };

// Full ticket view: event, holder, payment receipt and the scannable QR code.
export default function TicketModal({ ticket, onClose, onUpdated }) {
  const { user } = useAuth();
  const event = ticket.event || {};
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !confirming && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, confirming]);

  const date = event.date ? new Date(event.date) : null;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const canCancel =
    user?.role === 'attendee' && ticket.status === 'confirmed' && !ticket.checkedIn && (!date || date >= startOfToday);
  const statusStyle =
    ticket.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700';

  return (
    <div className="fixed inset-0 z-[70] bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ticket details"
        onClick={(e) => e.stopPropagation()}
        className="ef-pop ef-print w-full max-w-2xl max-h-[94vh] overflow-y-auto bg-cream rounded-2xl shadow-2xl"
      >
        <div className="relative h-36 sm:h-44">
          <EventBanner event={event} size="md" />
          <button
            onClick={onClose}
            aria-label="Close"
            className="ef-noprint absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 text-white hover:bg-black/60 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="grid sm:grid-cols-[1fr_auto]">
          {/* Details */}
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] uppercase tracking-wider text-gold bg-gold/10 px-2 py-0.5 rounded-full">
                {getCategoryLabel(event.category || 'other')}
              </span>
              <span className={`text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full ${statusStyle}`}>{ticket.status}</span>
              {ticket.checkedIn && (
                <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-200 text-stone-700">Checked in</span>
              )}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink leading-tight">{event.title || 'Event'}</h2>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 mt-5 text-sm">
              <Item label="Date" value={date ? date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'} />
              <Item label="Time" value={event.time || '—'} />
              <Item label="Venue" value={event.venue || '—'} wide />
              <Item label="Ticket holder" value={user?.name} />
              <Item label="Attendees" value={`${ticket.quantity} ${ticket.quantity === 1 ? 'person' : 'people'}`} />
              <Item label="Ticket type" value={ticket.ticketType} />
              <Item label="Ticket code" value={<span className="font-mono">{ticket.ticketCode}</span>} />
            </dl>

            <div className="mt-5 pt-4 border-t border-dashed border-stone-300">
              <p className="text-[11px] uppercase tracking-wider text-stone-500 mb-2">Payment</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Item label="Amount paid" value={ticket.payment ? rupees(ticket.payment.amount) : rupees(ticket.totalPrice)} />
                <Item
                  label="Method"
                  value={ticket.payment ? `${METHOD_LABEL[ticket.payment.method] || ''}${ticket.payment.method !== 'free' ? ` · ${ticket.payment.display}` : ''}` : '—'}
                />
                {ticket.payment?.transactionId && (
                  <Item label="Transaction ID" value={<span className="font-mono text-xs">{ticket.payment.transactionId}</span>} />
                )}
                <Item
                  label="Booked on"
                  value={new Date(ticket.payment?.paidAt || ticket.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                />
              </dl>
            </div>

            {ticket.status === 'cancelled' && (
              <div className="mt-5 rounded-xl bg-red-50 border border-red-200 p-4">
                <p className="text-[11px] uppercase tracking-wider text-red-700 mb-2">
                  Cancelled{ticket.cancelledAt && ` on ${new Date(ticket.cancelledAt).toLocaleDateString([], { dateStyle: 'medium' })}`}
                </p>
                {ticket.refund && ticket.refund.paidAmount > 0 ? (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <Item label="Amount paid" value={rupees(ticket.refund.paidAmount)} />
                    <Item label={`Cancellation fee (${ticket.refund.feePercent}%)`} value={`− ${rupees(ticket.refund.fee)}`} />
                    <Item label="Refunded" value={<span className="font-semibold text-emerald-700">{rupees(ticket.refund.amount)}</span>} />
                    <Item label="Refunded to" value={ticket.refund.destination || 'Original payment method'} />
                    {ticket.refund.refundId && <Item label="Refund ID" value={<span className="font-mono text-xs">{ticket.refund.refundId}</span>} wide />}
                  </dl>
                ) : (
                  <p className="text-sm text-stone-700">This was a free ticket, so there was nothing to refund.</p>
                )}
              </div>
            )}
          </div>

          {/* QR stub */}
          <div className="relative sm:w-60 p-5 sm:p-6 flex flex-col items-center justify-center bg-white sm:border-l-2 border-t-2 sm:border-t-0 border-dashed border-stone-300">
            {ticket.qrCode ? (
              <img
                src={ticket.qrCode}
                alt="Ticket QR code"
                className={`w-44 h-44 ${ticket.status === 'cancelled' ? 'opacity-25 grayscale' : ''}`}
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-xs text-stone-400 border border-dashed rounded">No QR</div>
            )}
            <p className="text-xs text-stone-500 mt-2 text-center">
              {ticket.status === 'cancelled' ? 'No longer valid for entry' : 'Scan at the entrance'}
            </p>
            <p className="font-mono text-sm text-ink mt-1">{ticket.ticketCode}</p>
          </div>
        </div>

        <div className="ef-noprint flex flex-wrap gap-2 justify-end px-5 sm:px-6 py-4 border-t border-stone-200 bg-white rounded-b-2xl">
          {canCancel && (
            <button
              onClick={() => setConfirming(true)}
              className="mr-auto px-4 py-2 text-sm text-red-600 rounded-lg hover:bg-red-50"
            >
              Cancel ticket
            </button>
          )}
          {ticket.verifyPath && (
            <a href={ticket.verifyPath} target="_blank" rel="noreferrer" className="px-4 py-2 text-sm text-gold-dark rounded-lg hover:bg-gold/10">
              Open verification page
            </a>
          )}
          {ticket.qrCode && ticket.status === 'confirmed' && (
            <a
              href={ticket.qrCode}
              download={`EpicFrame-ticket-${ticket.ticketCode}.png`}
              className="px-4 py-2 text-sm border border-gold/50 text-gold-dark rounded-lg hover:bg-gold/10"
            >
              Download QR
            </a>
          )}
          <button onClick={() => window.print()} className="px-4 py-2 text-sm border border-gold/50 text-gold-dark rounded-lg hover:bg-gold/10">
            Print ticket
          </button>
          {event._id && (
            <Link to={`/events/${event._id}`} onClick={onClose} className="px-4 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark">
              Event page
            </Link>
          )}
        </div>
      </div>

      {confirming && (
        <CancelDialog
          ticket={ticket}
          onBack={() => setConfirming(false)}
          onCancelled={(updated) => {
            setConfirming(false);
            onUpdated?.(updated);
          }}
        />
      )}
    </div>
  );
}

// Confirmation step: shows exactly what will be refunded before cancelling.
function CancelDialog({ ticket, onBack, onCancelled }) {
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    getRefundQuote(ticket._id)
      .then(setQuote)
      .catch((err) => setError(err.response?.data?.message || 'This ticket can’t be cancelled right now.'));
  }, [ticket._id]);

  const confirm = async () => {
    setWorking(true);
    setError('');
    try {
      onCancelled(await cancelTicket(ticket._id));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel the ticket.');
      setWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-ink/50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); if (!working) onBack(); }}>
      <div role="alertdialog" aria-modal="true" aria-label="Cancel ticket" onClick={(e) => e.stopPropagation()} className="ef-pop w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6">
        <h3 className="font-serif text-2xl font-semibold text-ink">Cancel this ticket?</h3>
        <p className="text-sm text-stone-500 mt-1">
          {ticket.ticketType} × {ticket.quantity} for {ticket.event?.title}. Your QR code will stop working and the seats will be released.
        </p>

        {!quote && !error && <p className="text-sm text-stone-400 mt-5">Calculating your refund…</p>}

        {quote && (
          <dl className="mt-5 rounded-xl bg-beige/70 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone-600">Amount paid</dt>
              <dd className="text-ink">{rupees(quote.paidAmount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone-600">Cancellation fee ({quote.feePercent}%)</dt>
              <dd className="text-red-600">− {rupees(quote.fee)}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-stone-300 font-semibold">
              <dt className="text-ink">You get back</dt>
              <dd className="text-emerald-700">{rupees(quote.amount)}</dd>
            </div>
            {quote.paidAmount > 0 && (
              <p className="text-xs text-stone-500 pt-1">Refunded to {quote.destination || 'your original payment method'}.</p>
            )}
          </dl>
        )}

        {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-4">{error}</p>}

        <div className="mt-6 flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
          <button onClick={onBack} disabled={working} className="px-4 py-2 text-sm text-stone-600 rounded-lg hover:bg-stone-100">
            Keep ticket
          </button>
          <button
            onClick={confirm}
            disabled={!quote || working}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            {working ? 'Cancelling…' : quote?.paidAmount > 0 ? `Cancel & refund ${rupees(quote.amount)}` : 'Cancel ticket'}
          </button>
        </div>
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
