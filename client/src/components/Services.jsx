const SERVICES = [
  { id: 1, title: 'Birthday Planning', image: '/birthday.jpg' },
  { id: 2, title: 'Anniversary Planning', image: '/anniversary.jpg' },
  { id: 3, title: 'Virtual Event Planning', image: '/virtual.jpg' },
  { id: 4, title: 'Hybrid Event Planning', image: '/hybrid.jpg' },
  { id: 5, title: 'Wedding Planning', image: '/wedding.jpg' },
  { id: 6, title: 'Concert Planning', image: '/concert.jpg' },
];

export default function Services() {
  return (
    <section id="services" className="px-8 sm:px-12 lg:px-16 py-16">
      <h2 className="text-3xl font-serif tracking-widest text-ink mb-1 text-center">OUR SERVICES</h2>
      <p className="text-gray-500 text-center mb-8">Everything we plan, host, and bring to life.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {SERVICES.map((service) => (
          <div key={service.id} className="group relative h-64 overflow-hidden rounded-lg shadow-md">
            <img
              src={service.image}
              alt={service.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-ink/40 group-hover:bg-ink/55 transition-colors" />
            <h3 className="absolute inset-0 flex items-center justify-center text-cream text-xl font-serif tracking-wide text-center px-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 bg-gold/80">
              {service.title}
            </h3>
          </div>
        ))}
      </div>
    </section>
  );
}
