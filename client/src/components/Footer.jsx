import { Link } from 'react-router-dom';
import './footer.css';

const MENU = [
  { label: 'Home', href: '/' },
  { label: 'Services', href: '/#services' },
  { label: 'Discover events', href: '/#events' },
  { label: 'About', href: '/#about' },
  { label: 'Sign in', to: '/login' },
];

const ESSENTIALS = [
  { label: 'My tickets', to: '/my-tickets' },
  { label: 'Notifications', to: '/notifications' },
  { label: 'Organizer dashboard', to: '/organizer' },
  { label: 'Create an event', to: '/organizer/events/new' },
  { label: 'Account settings', to: '/settings' },
];

const WE_PLAN = [
  'Weddings',
  'Birthdays',
  'Anniversaries',
  'Concerts',
  'Virtual events',
  'Hybrid events',
];

function FooterLink({ item }) {
  return item.to ? <Link to={item.to}>{item.label}</Link> : <a href={item.href}>{item.label}</a>;
}

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__stage" aria-hidden="true">
        <video className="footer__video" src="/event-video.mp4" autoPlay muted loop playsInline preload="metadata" />
      </div>

      <p className="footer__wordmark" aria-hidden="true">
        EpicFrame
      </p>
      <div className="footer__fog" aria-hidden="true" />

      <div className="footer__content">
        <div className="brand">
          <Link className="brand__logo" to="/" aria-label="EpicFrame home">
            <img className="brand__mark" src="/epicframe-icon.png" alt="" aria-hidden="true" />
            EpicFrame
          </Link>
          <h2 className="brand__title">Events made easy</h2>
          <p className="brand__text">
            EpicFrame plans and hosts weddings, birthdays, anniversaries, concerts, and virtual or
            hybrid events. We handle every detail, from the first idea to the last dance.
          </p>
          <a className="brand__cta" href="/#events">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
              <path d="M3.5 10h17M8 3v4M16 3v4" />
            </svg>
            Discover events
          </a>
          <p className="brand__copy">© {new Date().getFullYear()} EpicFrame. All rights reserved.</p>
          <p className="brand__by">
            Made with <span className="brand__heart" aria-label="love">♥</span> by
            <span className="brand__author">
              <span className="brand__avatar" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <rect width="24" height="24" />
                  <circle cx="12" cy="9.2" r="4.4" />
                  <path d="M3 25c0-6 4-9.4 9-9.4S21 19 21 25Z" />
                </svg>
              </span>
              Chayan Ghosh
            </span>
          </p>
          <ul className="brand__status" aria-label="What you get">
            <li className="chip">
              <span className="chip__dot" aria-hidden="true" />
              Free to browse
            </li>
            <li className="chip">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />
              </svg>
              QR-code tickets
            </li>
            <li className="chip">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8Z" />
              </svg>
              6 event types
            </li>
          </ul>
        </div>

        <nav className="col col--menu" aria-label="Menu">
          <h3 className="col__title">Menu</h3>
          <ul className="col__list">
            {MENU.map((item) => (
              <li key={item.label}>
                <FooterLink item={item} />
              </li>
            ))}
          </ul>
        </nav>

        <nav className="col" aria-label="Essentials">
          <h3 className="col__title">Essentials</h3>
          <ul className="col__list">
            {ESSENTIALS.map((item) => (
              <li key={item.label}>
                <FooterLink item={item} />
              </li>
            ))}
          </ul>
        </nav>

        <nav className="col" aria-label="We plan">
          <h3 className="col__title">We plan</h3>
          <ul className="col__list">
            {WE_PLAN.map((label) => (
              <li key={label}>
                <a href="/#services">{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
