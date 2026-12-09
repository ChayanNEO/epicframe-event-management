import { useEffect, useRef, useState } from 'react';
import { createCanopy } from './scene.js';
import { createPetals } from './petals.js';
import './hero.css';

// Full-screen hero: a glowing WebGL point-cloud canopy of hanging wisteria, drifting petals
// on a 2D canvas above it, and the headline. Hovering the arrow bursts the canopy into
// floating lights; leaving reassembles it. Page scroll flies the camera through the arbor.
export default function WisteriaHero({ onExplore }) {
  const sectionRef = useRef(null);
  const glRef = useRef(null);
  const petalsRef = useRef(null);
  const canopyRef = useRef(null);
  const fxRef = useRef({ hover: false, px: 0.5, py: 0.5, shown: false, active: true });
  const [on, setOn] = useState(false);

  useEffect(() => {
    const fx = fxRef.current;
    const section = sectionRef.current;

    const show = () => {
      fx.shown = true;
      setOn(true);
    };

    let canopy = null;
    try {
      canopy = createCanopy(glRef.current, { onShown: show });
    } catch (err) {
      // No WebGL: keep the static dark hero + petals rather than breaking the page.
      console.warn('Wisteria canopy unavailable:', err);
      show();
    }
    canopyRef.current = canopy;
    const petals = createPetals(petalsRef.current, fx);

    const onMove = (e) => {
      const r = section.getBoundingClientRect();
      fx.px = (e.clientX - r.left) / r.width;
      fx.py = (e.clientY - r.top) / r.height;
      canopy?.setPointer(fx.px, fx.py);
    };
    const onLeave = () => canopy?.clearPointer();
    const onScroll = () => canopy?.setScroll(window.scrollY);

    section.addEventListener('pointermove', onMove);
    section.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    // Pause rendering while the hero is scrolled out of view.
    const io = new IntersectionObserver(([entry]) => {
      fx.active = entry.isIntersecting;
      canopy?.setActive(entry.isIntersecting);
      if (entry.isIntersecting) petals.wake();
    });
    io.observe(section);

    return () => {
      io.disconnect();
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      petals.dispose();
      canopy?.dispose();
      canopyRef.current = null;
    };
  }, []);

  const setHover = (v) => {
    fxRef.current.hover = v;
    canopyRef.current?.setHover(v);
  };

  return (
    <section ref={sectionRef} className="wh-hero relative -mt-20 h-screen overflow-hidden bg-[#0b090c]">
      <div ref={glRef} className="wh-gl" aria-hidden="true" />
      <canvas ref={petalsRef} className="wh-petals" aria-hidden="true" />
      <div className="wh-shade" aria-hidden="true" />

      <div className={`wh-ui${on ? ' on' : ''}`}>
        <div className="wh-copy">
          <h1 className="wh-title">Hung with light.</h1>
          <p className="wh-cap">
            Weddings, concerts and long summer nights.
            <br />
            Planned beautifully, from first idea to last dance.
          </p>
          <button
            type="button"
            className="wh-go"
            aria-label="Discover events"
            onPointerEnter={() => setHover(true)}
            onPointerLeave={() => setHover(false)}
            onFocus={() => setHover(true)}
            onBlur={() => setHover(false)}
            onClick={onExplore}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16M14 6l6 6-6 6" />
            </svg>
          </button>
        </div>
        <div className="wh-corner" aria-hidden="true">
          <span>Scroll to wander</span>
          <i />
        </div>
      </div>
    </section>
  );
}
