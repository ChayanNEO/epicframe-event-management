import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

// Dismiss the intro splash from index.html once the page has loaded. The first visit in a
// tab plays the whole intro; reloads after that only hold it briefly.
function dismissSplash() {
  const splash = document.getElementById('ef-splash');
  if (!splash) return;

  // index.html marks repeat visits in this tab with .ef-quick (a compressed intro).
  const quick = splash.classList.contains('ef-quick');
  const minVisible = quick ? 1000 : 2600; // ms since navigation start

  // Once every letter has risen, swap to the looping light sweep.
  if (!quick) setTimeout(() => splash.classList.add('ef-shine'), Math.max(0, 1850 - performance.now()));

  let done = false;
  const hide = () => {
    if (done) return;
    done = true;
    setTimeout(() => {
      splash.classList.add('ef-done');
      setTimeout(() => splash.remove(), 1200);
    }, Math.max(0, minVisible - performance.now()));
  };

  if (document.readyState === 'complete') hide();
  else window.addEventListener('load', hide, { once: true });
  setTimeout(hide, 6000); // never trap the user behind a slow asset
}
dismissSplash();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
