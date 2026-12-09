import { useEffect, useState } from 'react';
import { listEvents } from '../api/events';
import EventCard from '../components/EventCard.jsx';
import Services from '../components/Services.jsx';
import WisteriaHero from '../components/hero/WisteriaHero.jsx';
import { EVENT_CATEGORIES } from '../constants/eventCategories';

export default function Home() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    listEvents({ search: search || undefined, category: category || undefined })
      .then(setEvents)
      .catch(() => setError('Failed to load events'))
      .finally(() => setLoading(false));
  }, [search, category]);

  return (
    <div>
      {/* Hero */}
      <WisteriaHero
        onExplore={() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' })}
      />

      <Services />

      {/* Event discovery */}
      <section id="events" className="px-8 sm:px-12 lg:px-16 py-16">
        <h2 className="text-3xl font-serif tracking-widest text-ink mb-1">Discover events</h2>
        <p className="text-gray-500">Browse published events — no login required.</p>

        <div className="flex flex-wrap gap-3 mt-6">
          <input
            type="text"
            placeholder="Search by title, venue…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[200px] border border-gold/60 bg-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="border border-gold/60 bg-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold"
          >
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="text-red-600 mt-4">{error}</p>}
        {loading ? (
          <p className="text-gray-500 mt-8">Loading events…</p>
        ) : events.length === 0 ? (
          <p className="text-gray-500 mt-8">No events found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        )}
      </section>

      {/* About */}
      <section id="about" className="px-8 sm:px-12 lg:px-16 py-16 text-center">
        <div className="max-w-3xl mx-auto">
          <h4 className="font-script text-gold text-2xl mb-2">Events</h4>
          <h2 className="text-3xl font-serif tracking-widest text-ink mb-4">ABOUT</h2>
          <p className="leading-loose tracking-wide text-gray-600">
            At EpicFrame, we turn ideas into unforgettable experiences. With a passion for
            creativity and a commitment to precision, we specialise in planning and hosting
            events that leave a lasting impression — from conferences and workshops to weddings
            and concerts. Whether it's an intimate gathering or a large-scale production, we
            focus on the details so you can enjoy the moment.
          </p>
        </div>
      </section>
    </div>
  );
}
