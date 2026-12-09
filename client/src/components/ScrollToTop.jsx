import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// React Router keeps the window's scroll position when the route changes, so opening an
// event from far down the homepage used to land near the footer of the next page.
// Jump to the top on every page change instead. Links to an in-page #anchor are left
// alone so they can still scroll to their section.
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
}
