import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar({ onLoginClick, onSignupClick }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [showMenu, setShowMenu] = useState(false);
  const [scrollPastHero, setScrollPastHero] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrollPastHero(window.scrollY > window.innerHeight - 80);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Only the homepage has a dark full-bleed hero to float over — everywhere else
  // (organizer/attendee pages, event details) has a plain light background, so the
  // navbar should always render in dark text there. Login/Register keep a full-page
  // dark photo background, so they stay light regardless of scroll.
  const isHome = location.pathname === '/';
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const scrolled = isHome ? scrollPastHero : !isAuthPage;

  const handleLogout = () => {
    // A hard redirect avoids a client-side routing race: if we clear the user while still
    // mounted on a protected route, ProtectedRoute can catch (its own route + no user) for
    // a frame and bounce to /login before our own navigation takes effect.
    logout();
    window.location.href = '/';
  };

  const avatarSrc = user?.role === 'organizer' ? '/organizer.jpg' : user?.role === 'attendee' ? '/attendee.jpg' : null;
  const overviewPath = user?.role === 'organizer' ? '/organizer' : user?.role === 'admin' ? '/admin' : '/dashboard';

  const renderAvatar = (sizeClass) =>
    avatarSrc ? (
      <img src={avatarSrc} alt="" className={`${sizeClass} object-cover`} />
    ) : (
      <div className={`${sizeClass} flex items-center justify-center bg-gold text-cream font-semibold`}>
        {user?.name?.[0]?.toUpperCase()}
      </div>
    );

  const outlineButtonClass = scrolled
    ? 'px-4 py-1.5 text-sm uppercase tracking-wide border border-gold-light text-ink rounded hover:bg-gold-light hover:text-ink transition-colors'
    : 'px-4 py-1.5 text-sm uppercase tracking-wide border border-gold-light text-cream rounded hover:bg-gold-light hover:text-ink transition-colors drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]';

  const menuItemClass = 'block px-4 py-2 text-sm text-ink hover:bg-gold/10 transition-colors';

  return (
    <nav className="fixed top-0 inset-x-0 z-50 bg-transparent">
      <div className="w-full grid grid-cols-[auto_1fr_auto] items-center gap-6 px-8 sm:px-12 lg:px-16 h-20">
        <Link to="/" className="justify-self-start" aria-label="EpicFrame home">
          <img
            src={scrolled ? '/epicframe-logo.png' : '/epicframe-logo-light.png'}
            alt="EpicFrame"
            className={`h-9 w-auto ${scrolled ? '' : 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]'}`}
          />
        </Link>

        <div
          className={`${
            showMenu ? 'flex' : 'hidden'
          } md:hidden absolute top-full left-0 w-full flex-col bg-ink/95 gap-6 items-center py-6 justify-self-center`}
        >
          {!user && (
            <>
              <button
                onClick={() => {
                  setShowMenu(false);
                  onLoginClick();
                }}
                className="px-4 py-1.5 text-sm uppercase tracking-wide border border-gold-light text-cream rounded"
              >
                Login
              </button>
              <button
                onClick={() => {
                  setShowMenu(false);
                  onSignupClick();
                }}
                className="px-4 py-1.5 text-sm uppercase tracking-wide bg-gold text-cream rounded"
              >
                Sign up
              </button>
            </>
          )}
          {user && (
            <div className="flex flex-col items-center gap-3 w-full px-6">
              <div className="flex items-center gap-2 text-cream">
                {renderAvatar('w-8 h-8 rounded-full border border-gold-light')}
                <span className="text-sm font-medium">{user.name}</span>
              </div>
              <Link to={overviewPath} onClick={() => setShowMenu(false)} className="text-cream/90 text-sm uppercase tracking-wide hover:text-gold-light">
                Overview
              </Link>
              <Link to="/my-tickets" onClick={() => setShowMenu(false)} className="text-cream/90 text-sm uppercase tracking-wide hover:text-gold-light">
                My Tickets
              </Link>
              <Link to="/notifications" onClick={() => setShowMenu(false)} className="text-cream/90 text-sm uppercase tracking-wide hover:text-gold-light">
                Notifications
              </Link>
              <Link to="/settings" onClick={() => setShowMenu(false)} className="text-cream/90 text-sm uppercase tracking-wide hover:text-gold-light">
                Settings
              </Link>
              <button onClick={handleLogout} className="mt-2 px-4 py-1.5 text-sm uppercase tracking-wide border border-gold-light text-cream rounded">
                Sign out
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 justify-self-end">
          <div className="hidden md:flex items-center gap-3">
            {!user && (
              <>
                <button onClick={onLoginClick} className={outlineButtonClass}>
                  Login
                </button>
                <button
                  onClick={onSignupClick}
                  className="px-4 py-1.5 text-sm uppercase tracking-wide bg-gold text-cream rounded hover:bg-gold-light hover:text-ink transition-colors"
                >
                  Sign up
                </button>
              </>
            )}
            {user && (
              <div className="relative group">
                <button
                  type="button"
                  title={user.name}
                  aria-label="Account menu"
                  className="rounded-full w-10 h-10 border-2 border-gold-light overflow-hidden hover:opacity-80 transition-opacity"
                >
                  {renderAvatar('w-full h-full')}
                </button>

                <div className="invisible opacity-0 translate-y-1 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150 absolute right-0 top-full pt-2 w-56 z-50">
                  <div className="bg-cream rounded-xl shadow-xl border border-gold/30 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gold/20">
                      <p className="font-semibold text-sm text-ink truncate">{user.name}</p>
                      <p className="text-xs text-stone-500 truncate">{user.email}</p>
                    </div>
                    <Link to={overviewPath} className={menuItemClass}>
                      Overview
                    </Link>
                    <Link to="/my-tickets" className={menuItemClass}>
                      My Tickets
                    </Link>
                    <Link to="/notifications" className={menuItemClass}>
                      Notifications
                    </Link>
                    <Link to="/settings" className={menuItemClass}>
                      Settings
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 border-t border-gold/20 transition-colors"
                    >
                      Log out
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            className={`md:hidden text-2xl transition-colors ${
              scrolled ? 'text-ink' : 'text-cream drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]'
            }`}
            onClick={() => setShowMenu((s) => !s)}
            aria-label="Toggle menu"
          >
            {showMenu ? '✕' : '☰'}
          </button>
        </div>
      </div>
    </nav>
  );
}
