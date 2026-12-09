import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { myRegistrations } from '../../api/events';

export default function MyTickets() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    myRegistrations()
      .then(setRegistrations)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-ink mb-6">My tickets</h1>
      {registrations.length === 0 ? (
        <p className="text-stone-500">
          You haven't registered for any events yet. <Link to="/" className="text-gold-dark">Browse events</Link>.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {registrations.map((r) => (
            <div key={r._id} className="border border-stone-200 rounded-xl p-4 flex gap-4">
              {r.qrCode && <img src={r.qrCode} alt="Ticket QR code" className="w-24 h-24" />}
              <div>
                <Link to={`/events/${r.event?._id}`} className="font-semibold text-ink hover:text-gold-dark">
                  {r.event?.title}
                </Link>
                <p className="text-sm text-stone-500">
                  {r.event?.date && new Date(r.event.date).toLocaleDateString()} • {r.event?.venue}
                </p>
                <p className="text-sm text-stone-700 mt-1">
                  {r.ticketType} x{r.quantity} — ₹{r.totalPrice}
                </p>
                <span
                  className={`inline-block text-xs mt-2 px-2 py-0.5 rounded-full ${
                    r.status === 'confirmed' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {r.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
