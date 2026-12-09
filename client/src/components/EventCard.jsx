import { Link } from 'react-router-dom';
import { assetUrl } from '../api/client';
import { getCategoryLabel } from '../constants/eventCategories';

export default function EventCard({ event }) {
  const minPrice = event.ticketTypes?.length
    ? Math.min(...event.ticketTypes.map((t) => t.price))
    : null;

  return (
    <Link
      to={`/events/${event._id}`}
      className="group block bg-cream rounded-lg border border-gold/30 overflow-hidden hover:shadow-xl transition-shadow"
    >
      <div className="h-40 bg-gold/10 flex items-center justify-center overflow-hidden relative">
        {event.bannerImage ? (
          <img
            src={assetUrl(event.bannerImage)}
            alt={event.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <span className="text-gold/60 text-sm">No image</span>
        )}
      </div>
      <div className="p-4">
        <span className="inline-block text-xs font-medium uppercase tracking-wide text-gold bg-gold/10 px-2 py-0.5 rounded-full mb-2">
          {getCategoryLabel(event.category)}
        </span>
        <h3 className="font-serif text-lg text-ink line-clamp-1">{event.title}</h3>
        <p className="text-sm text-gray-500 mt-1">
          {new Date(event.date).toLocaleDateString()} • {event.venue}
        </p>
        {minPrice !== null && <p className="text-sm font-medium text-gold-dark mt-2">from ₹{minPrice}</p>}
      </div>
    </Link>
  );
}
