import { useEffect, useState } from 'react';
import { listEvents } from '../api/events';
import EventCard from '../components/EventCard.jsx';
import Services from '../components/Services.jsx';
import WisteriaHero from '../components/hero/WisteriaHero.jsx';
import { EVENT_CATEGORIES } from '../constants/eventCategories';
import Loader from '../components/Loader.jsx';

const FEATURES = [
  {
    title: 'Discover Events',
    text: 'Browse and search published events by title, venue or category. No login needed.',
    icon: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
  },
  {
    title: 'Easy Registration',
    text: 'Register for any event in a click and manage or cancel your bookings anytime.',
    icon: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  },
  {
    title: 'QR Code Tickets',
    text: 'Every registration gets a digital ticket with a unique QR code for quick check-in.',
    icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z',
  },
  {
    title: 'Notifications & Emails',
    text: 'Get instant in-app alerts and email confirmations for bookings and updates.',
    icon: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
  },
  {
    title: 'Event Management',
    text: 'Organizers create and edit events with banners, categories, venues and agendas.',
    icon: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  },
  {
    title: 'Announcements',
    text: 'Send updates straight to everyone registered for your event.',
    icon: 'M3 11l18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6',
  },
  {
    title: 'Live Analytics',
    text: 'Track registrations and event performance with clear dashboards.',
    icon: 'M18 20V10M12 20V4M6 20v-6',
  },
  {
    title: 'Sponsors & Exhibitors',
    text: 'Show off sponsors and exhibitors on your event page, with approvals and admin oversight.',
    icon: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  },
];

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
          <Loader label="Loading events" />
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

        <div className="max-w-6xl mx-auto mt-14">
          <h3 className="text-2xl font-serif tracking-widest text-ink mb-1">FEATURES WE PROVIDE</h3>
          <p className="text-gray-500 mb-8">Everything you need to plan, run and attend events in one place.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="bg-white rounded-lg border border-gold/20 p-6 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200"
              >
                <div className="w-11 h-11 rounded-full bg-gold/10 text-gold flex items-center justify-center mb-4">
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={f.icon} />
                  </svg>
                </div>
                <h4 className="font-serif text-lg font-semibold text-ink mb-1">{f.title}</h4>
                <p className="text-sm text-gray-600 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
