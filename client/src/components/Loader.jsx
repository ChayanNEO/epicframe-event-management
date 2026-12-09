// In-page loader: a miniature of the intro splash. Four corner brackets snap in and out
// in turn around a pulsing dot, as if a camera were hunting for focus.
export default function Loader({ label = 'Loading', className = '' }) {
  return (
    <div role="status" className={`ef-loader flex flex-col items-center justify-center gap-4 py-16 ${className}`}>
      <div className="ef-loader-frame" aria-hidden="true">
        <span className="tl" />
        <span className="tr" />
        <span className="br" />
        <span className="bl" />
        <i />
      </div>
      <p className="text-xs uppercase tracking-[0.35em] text-gold/80">
        {label}
        <span className="ef-loader-dots" aria-hidden="true">
          <b>.</b>
          <b>.</b>
          <b>.</b>
        </span>
      </p>
    </div>
  );
}
