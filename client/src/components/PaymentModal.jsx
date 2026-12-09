import { useEffect, useState } from 'react';
import { cancelOrder, payForOrder } from '../api/events';

// Dummy checkout pop-up ("EpicPay", test mode). It runs a real round-trip to the server,
// which validates the details and issues the ticket only when the payment succeeds.
// No money moves and no card data is stored.

const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank'];
const METHODS = [
  { id: 'card', label: 'Card', icon: 'M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 10h20M6 15h4' },
  { id: 'upi', label: 'UPI', icon: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2' },
  { id: 'netbanking', label: 'Net banking', icon: 'M3 21h18M5 21V10M19 21V10M9 21v-6h6v6M2 10l10-7 10 7' },
];

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function cardBrand(digits) {
  if (/^4/.test(digits)) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'AMEX';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  return '';
}

function useCountdown(until) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(until) - Date.now()));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, new Date(until) - Date.now())), 1000);
    return () => clearInterval(t);
  }, [until]);
  return left;
}

export default function PaymentModal({ order, onClose, onPaid }) {
  const isFree = order.totalPrice === 0;
  const [method, setMethod] = useState('card');
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '', name: '' });
  const [upiId, setUpiId] = useState('');
  const [bank, setBank] = useState('');
  const [stage, setStage] = useState('form'); // form | processing | success
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const left = useCountdown(order.holdExpiresAt);

  // Leaving before paying gives the held seats back straight away.
  const close = () => {
    if (stage === 'processing') return;
    if (stage !== 'success') cancelOrder(order._id).catch(() => {});
    onClose(ticket);
  };

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  });

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    setStage('processing');
    const payload = isFree ? {} : method === 'card' ? { method, card } : method === 'upi' ? { method, upiId } : { method, bank };
    try {
      // A short minimum keeps the "talking to the bank" moment readable.
      const [result] = await Promise.all([payForOrder(order._id, payload), wait(1800)]);
      setTicket(result);
      setStage('success');
      onPaid?.(result);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed. Please try again.');
      setStage('form');
    }
  };

  const digits = card.number.replace(/\D/g, '');
  const brand = cardBrand(digits);
  const mins = Math.floor(left / 60000);
  const secs = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const field = 'w-full border border-stone-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/15 bg-white';

  return (
    <div className="fixed inset-0 z-[70] bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Payment"
        onClick={(e) => e.stopPropagation()}
        className="ef-pop w-full max-w-md max-h-[94vh] overflow-y-auto bg-white rounded-2xl shadow-2xl"
      >
        {/* Gateway header */}
        <div className="bg-gradient-to-r from-gold-dark to-gold text-cream px-5 py-4 rounded-t-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span className="font-semibold tracking-wide">EpicPay</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider bg-amber-300 text-ink px-1.5 py-0.5 rounded">Test mode</span>
            </div>
            {stage !== 'processing' && (
              <button onClick={close} aria-label="Close" className="text-cream/80 hover:text-cream text-xl leading-none">
                ✕
              </button>
            )}
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-cream/70">Paying EpicFrame for</p>
              <p className="font-serif text-lg leading-tight line-clamp-1">{order.event.title}</p>
              <p className="text-xs text-cream/80">
                {order.ticketType} × {order.quantity}
              </p>
            </div>
            <p className="text-2xl font-semibold whitespace-nowrap">{isFree ? 'Free' : rupees(order.totalPrice)}</p>
          </div>
        </div>

        {stage === 'processing' && (
          <div className="px-6 py-14 text-center">
            <div className="ef-pay-spinner mx-auto" />
            <p className="mt-6 font-medium text-ink">{isFree ? 'Confirming your registration…' : 'Processing payment…'}</p>
            <p className="text-xs text-stone-500 mt-1">Please don't close this window.</p>
          </div>
        )}

        {stage === 'success' && ticket && (
          <div className="px-6 py-8 text-center">
            <svg viewBox="0 0 52 52" className="ef-check w-16 h-16 mx-auto" aria-hidden="true">
              <circle cx="26" cy="26" r="24" fill="none" />
              <path fill="none" d="M15 27l7 7 15-15" />
            </svg>
            <h3 className="mt-4 text-xl font-serif font-semibold text-ink">{isFree ? 'You’re registered!' : 'Payment successful'}</h3>
            {!isFree && (
              <p className="text-xs text-stone-500 mt-1">
                {rupees(ticket.payment.amount)} paid via {ticket.payment.display} · Txn {ticket.payment.transactionId}
              </p>
            )}
            <div className="mt-5 inline-block p-3 bg-white border border-stone-200 rounded-xl shadow-sm">
              <img src={ticket.qrCode} alt="Ticket QR code" className="w-44 h-44" />
            </div>
            <p className="text-xs text-stone-500 mt-2">
              Ticket <span className="font-mono text-ink">{ticket.ticketCode}</span> · show this QR at the entrance
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
              <button
                onClick={() => onClose(ticket, { viewTicket: true })}
                className="px-5 py-2.5 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark transition-colors"
              >
                View ticket details
              </button>
              <button onClick={() => onClose(ticket)} className="px-5 py-2.5 text-sm text-stone-600 rounded-lg hover:bg-stone-100">
                Done
              </button>
            </div>
          </div>
        )}

        {stage === 'form' && (
          <form onSubmit={pay} className="px-5 py-5 space-y-4">
            {left > 0 ? (
              <p className="text-xs text-stone-500">
                Seats held for you for{' '}
                <span className={`font-mono font-medium ${left < 120000 ? 'text-red-600' : 'text-ink'}`}>
                  {mins}:{secs}
                </span>
              </p>
            ) : (
              <p className="text-xs text-amber-700">Your seat hold has expired — you can still pay if seats remain.</p>
            )}

            {isFree ? (
              <p className="text-sm text-stone-600 bg-beige rounded-lg p-4">
                This ticket is free. Confirm to get your QR ticket — no payment needed.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2" role="tablist">
                  {METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={method === m.id}
                      onClick={() => {
                        setMethod(m.id);
                        setError('');
                      }}
                      className={`flex flex-col items-center gap-1 py-2.5 rounded-lg border text-xs transition-colors ${
                        method === m.id ? 'border-gold bg-gold/5 text-gold-dark font-medium' : 'border-stone-200 text-stone-600 hover:border-gold/50'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={m.icon} />
                      </svg>
                      {m.label}
                    </button>
                  ))}
                </div>

                {method === 'card' && (
                  <div className="space-y-3">
                    <label className="block">
                      <span className="text-xs text-stone-500">Card number</span>
                      <div className="relative mt-1">
                        <input
                          required
                          inputMode="numeric"
                          autoComplete="cc-number"
                          placeholder="1234 5678 9012 3456"
                          value={card.number}
                          onChange={(e) =>
                            setCard({ ...card, number: e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ') })
                          }
                          className={`${field} pr-24 font-mono tracking-wider`}
                        />
                        {brand && (
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-gold-dark">{brand}</span>
                        )}
                      </div>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-stone-500">Expiry</span>
                        <input
                          required
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          placeholder="MM/YY"
                          value={card.expiry}
                          onChange={(e) => {
                            const d = e.target.value.replace(/\D/g, '').slice(0, 4);
                            setCard({ ...card, expiry: d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d });
                          }}
                          className={`${field} mt-1 font-mono`}
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-stone-500">CVV</span>
                        <input
                          required
                          type="password"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          placeholder="•••"
                          value={card.cvv}
                          onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                          className={`${field} mt-1 font-mono`}
                        />
                      </label>
                    </div>
                    <label className="block">
                      <span className="text-xs text-stone-500">Name on card</span>
                      <input
                        required
                        autoComplete="cc-name"
                        value={card.name}
                        onChange={(e) => setCard({ ...card, name: e.target.value })}
                        className={`${field} mt-1`}
                      />
                    </label>
                  </div>
                )}

                {method === 'upi' && (
                  <label className="block">
                    <span className="text-xs text-stone-500">UPI ID</span>
                    <input
                      required
                      placeholder="yourname@okaxis"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value.trim())}
                      className={`${field} mt-1`}
                    />
                    <span className="text-[11px] text-stone-400 mt-1 block">A collect request is simulated instantly in test mode.</span>
                  </label>
                )}

                {method === 'netbanking' && (
                  <div className="grid grid-cols-2 gap-2">
                    {BANKS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBank(b)}
                        className={`text-left text-sm px-3 py-2.5 rounded-lg border transition-colors ${
                          bank === b ? 'border-gold bg-gold/5 text-gold-dark font-medium' : 'border-stone-200 text-stone-700 hover:border-gold/50'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                )}

                <details className="text-[11px] text-stone-500 bg-beige/70 rounded-lg px-3 py-2">
                  <summary className="cursor-pointer font-medium text-stone-600">Test details</summary>
                  <ul className="mt-1.5 space-y-0.5 list-disc pl-4">
                    <li>
                      Success card: <span className="font-mono">4242 4242 4242 4242</span>, any future expiry, any CVV
                    </li>
                    <li>
                      Declined card: <span className="font-mono">4000 0000 0000 0002</span>
                    </li>
                    <li>
                      UPI: any ID like <span className="font-mono">name@okaxis</span> · <span className="font-mono">fail@upi</span> declines
                    </li>
                  </ul>
                </details>
              </>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!isFree && method === 'netbanking' && !bank}
              className="w-full py-3 rounded-lg bg-gold text-cream font-medium hover:bg-gold-dark disabled:opacity-50 transition-colors"
            >
              {isFree ? 'Confirm registration' : `Pay ${rupees(order.totalPrice)}`}
            </button>
            <p className="text-[11px] text-center text-stone-400">Secured by EpicPay · demo gateway, no real charge</p>
          </form>
        )}
      </div>
    </div>
  );
}
