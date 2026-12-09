import { useState } from 'react';
import { applySponsor, applyExhibitor } from '../api/events';

// Perks shown to people who choose to partner with an event. Final details are
// confirmed by the organizer when they approve the application.
const SPONSOR_TIERS = [
  {
    name: 'Platinum',
    tagline: 'Headline presence',
    perks: [
      'Logo featured at the top of the event page',
      'Thank-you mention in the opening session',
      '4 complimentary attendee passes',
      'First pick of exhibitor booth space',
      'Post-event attendance summary',
    ],
  },
  {
    name: 'Gold',
    tagline: 'Strong visibility',
    perks: [
      'Logo on the event page',
      'Shout-out in event announcements',
      '2 complimentary attendee passes',
      'Priority access to networking sessions',
    ],
  },
  {
    name: 'Silver',
    tagline: 'Show your support',
    perks: ['Name listed on the event page', '1 complimentary attendee pass', 'Thank-you in event announcements'],
  },
];

const EXHIBITOR_PERKS = [
  'Your own booth with a booth number on the event page',
  'Listing in the exhibitors section seen by every attendee',
  '2 exhibitor passes for your team',
  'Early venue access to set up your booth',
  'Meet attendees face to face and collect leads',
];

const inputCls =
  'w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/20';

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 mt-0.5 flex-shrink-0 text-gold-dark" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function SponsorForm({ eventId, defaultEmail }) {
  const [form, setForm] = useState({ name: '', contactEmail: defaultEmail || '', tier: 'Gold', logo: '' });
  const [state, setState] = useState({ busy: false, done: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, done: false, error: '' });
    try {
      await applySponsor(eventId, form);
      setState({ busy: false, done: true, error: '' });
    } catch (err) {
      setState({ busy: false, done: false, error: err.response?.data?.message || 'Could not submit your application' });
    }
  };

  if (state.done) {
    return (
      <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
        Thanks! Your {form.tier} sponsorship application is with the organizer. We’ll email {form.contactEmail} once it’s reviewed.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Sponsorship tier">
        {SPONSOR_TIERS.map((t) => {
          const selected = form.tier === t.name;
          return (
            <button
              key={t.name}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setForm({ ...form, tier: t.name })}
              className={`text-left rounded-xl border-2 p-4 cursor-pointer transition-all ${
                selected ? 'border-gold bg-gold/5 shadow-sm' : 'border-stone-200 bg-white hover:border-gold/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-ink">{t.name}</span>
                <span className={`w-4 h-4 mt-0.5 rounded-full border-2 flex-shrink-0 ${selected ? 'border-gold bg-gold ring-2 ring-inset ring-white' : 'border-stone-300'}`} />
              </div>
              <p className="text-xs text-stone-500 mb-2">{t.tagline}</p>
              <ul className="space-y-1.5">
                {t.perks.map((p) => (
                  <li key={p} className="flex gap-1.5 text-xs text-stone-700">
                    <Check />
                    {p}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input required placeholder="Company name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        <input required type="email" placeholder="Contact email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className={inputCls} />
        <input type="url" placeholder="Logo URL (optional)" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} className={`${inputCls} sm:col-span-2`} />
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={state.busy} className="bg-gold text-white rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-gold-dark disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors">
        {state.busy ? 'Submitting…' : `Apply as ${form.tier} sponsor`}
      </button>
    </form>
  );
}

function ExhibitorForm({ eventId, defaultEmail }) {
  const [form, setForm] = useState({ name: '', contactEmail: defaultEmail || '', description: '' });
  const [state, setState] = useState({ busy: false, done: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, done: false, error: '' });
    try {
      await applyExhibitor(eventId, form);
      setState({ busy: false, done: true, error: '' });
    } catch (err) {
      setState({ busy: false, done: false, error: err.response?.data?.message || 'Could not submit your application' });
    }
  };

  if (state.done) {
    return (
      <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
        Thanks! Your exhibitor application is with the organizer. We’ll email {form.contactEmail} with your booth details once it’s approved.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <p className="font-semibold text-ink mb-2">What exhibitors get</p>
        <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
          {EXHIBITOR_PERKS.map((p) => (
            <li key={p} className="flex gap-1.5 text-sm text-stone-700">
              <Check />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <input required placeholder="Company / booth name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
        <input required type="email" placeholder="Contact email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className={inputCls} />
        <textarea placeholder="What will you exhibit?" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputCls} sm:col-span-2`} />
      </div>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={state.busy} className="bg-gold text-white rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-gold-dark disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors">
        {state.busy ? 'Submitting…' : 'Apply as exhibitor'}
      </button>
    </form>
  );
}

// Optional, collapsed-by-default card: only people who want to sponsor or exhibit open it.
export default function PartnerOptIn({ eventId, defaultEmail }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('sponsor');

  return (
    <section className="rounded-xl border border-dashed border-gold/50 bg-gold/[0.03]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-4 text-left p-5 cursor-pointer"
      >
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">Want to sponsor or exhibit?</h2>
            <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">Optional</span>
          </div>
          <p className="text-sm text-stone-600 mt-1">
            Not needed for attending. Partner with this event for free passes, a spot on the event page and a booth.
          </p>
        </div>
        <svg viewBox="0 0 24 24" className={`w-5 h-5 flex-shrink-0 text-gold-dark transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4">
          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1" role="tablist">
            {[
              ['sponsor', 'Become a sponsor'],
              ['exhibitor', 'Get a booth'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => setMode(key)}
                className={`px-4 py-1.5 text-sm rounded-md cursor-pointer transition-all duration-200 ${mode === key ? 'bg-gold text-white shadow-sm' : 'text-stone-600 hover:text-gold-dark hover:bg-gold/10 active:scale-95'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === 'sponsor' ? (
            <SponsorForm eventId={eventId} defaultEmail={defaultEmail} />
          ) : (
            <ExhibitorForm eventId={eventId} defaultEmail={defaultEmail} />
          )}
          <p className="text-xs text-stone-500">Applications are reviewed by the organizer, who confirms the final perks when approving.</p>
        </div>
      )}
    </section>
  );
}
