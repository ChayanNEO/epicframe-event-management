// Full-screen transition played after a successful sign-in / sign-up. It reuses the intro
// splash's markup and styles (defined in index.html under #ef-splash), compressed with
// .ef-quick, and swaps the tagline for a welcome message.
//
//   const t = playAuthTransition('Welcome back, Asha');
//   await t.covered;  // the frame is fully up: safe to close modals and navigate
//   t.reveal();       // part the shutter to show the new page

const HOLD_MS = 1600; // how long the animation plays before the page underneath is swapped

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

export function playAuthTransition(tagline) {
  document.getElementById('ef-splash')?.remove();

  const letters = [...'EPICFRAME'].map((ch, i) => `<span style="--i: ${i}">${ch}</span>`).join('');
  const el = document.createElement('div');
  el.id = 'ef-splash';
  el.className = 'ef-quick';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', tagline);
  el.innerHTML = `
    <div class="ef-half top"></div>
    <div class="ef-half bottom"></div>
    <div class="ef-stage" aria-hidden="true">
      <span class="ef-c tl"></span><span class="ef-c tr"></span>
      <span class="ef-c br"></span><span class="ef-c bl"></span>
      <div class="ef-word">${letters}</div>
      <div class="ef-tag">${escapeHtml(tagline)}</div>
      <div class="ef-bar"><i></i></div>
    </div>
    <div class="ef-flash"></div>`;
  document.body.appendChild(el);

  // Once the letters have risen, start the looping light sweep.
  const shine = setTimeout(() => el.classList.add('ef-shine'), 850);

  return {
    covered: new Promise((resolve) => setTimeout(resolve, HOLD_MS)),
    reveal() {
      clearTimeout(shine);
      el.classList.add('ef-done');
      setTimeout(() => el.remove(), 1200);
    },
  };
}

export const firstName = (user) => user?.name?.trim().split(/\s+/)[0] || '';
