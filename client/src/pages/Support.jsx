import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from '../components/Loader.jsx';
import SupportStatusBadge from '../components/SupportStatusBadge.jsx';
import { myRegistrations } from '../api/events';
import {
  SUPPORT_CATEGORIES,
  createSupportTicket,
  getSupportTicket,
  listSupportTickets,
  replyToSupportTicket,
  setSupportTicketStatus,
  supportCategoryLabel,
} from '../api/support';

// One page for both sides of support:
//   organizers  → "Support Inbox": tickets attendees raised about their events
//   attendees   → "Help & Support": tickets they raised, plus a form to open a new one
// Routes: /support, /support/new (attendees), /support/:id

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'answered', label: 'Answered' },
  { value: 'resolved', label: 'Resolved' },
];

const timeAgo = (date) => {
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(date).toLocaleDateString();
};

export default function Support() {
  const { user } = useAuth();
  const { id } = useParams();
  const isOrganizer = user.role === 'organizer';
  const creating = id === 'new' && !isOrganizer;
  const activeId = id && id !== 'new' ? id : null;

  const [tickets, setTickets] = useState(null);
  const [filter, setFilter] = useState('');

  const loadTickets = () =>
    listSupportTickets(filter ? { status: filter } : undefined)
      .then(setTickets)
      .catch(() => setTickets([]));

  useEffect(() => {
    loadTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const openCount = useMemo(
    () => (tickets || []).filter((t) => (isOrganizer ? t.status === 'open' : t.status === 'answered')).length,
    [tickets, isOrganizer]
  );

  // On small screens show either the list or the selected panel, not both.
  const showPanelOnMobile = Boolean(activeId || creating);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-serif tracking-wide text-ink">{isOrganizer ? 'Support Inbox' : 'Help & Support'}</h1>
          <p className="text-sm text-stone-500 mt-1">
            {isOrganizer
              ? 'Questions and problems attendees have raised about your events.'
              : 'Ask an event organizer for help, and keep track of their replies.'}
          </p>
        </div>
        {!isOrganizer && (
          <Link
            to="/support/new"
            className="px-4 py-2 text-sm uppercase tracking-wide bg-gold text-cream rounded hover:bg-gold-dark transition-colors"
          >
            + New request
          </Link>
        )}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,360px)_1fr] gap-5">
        {/* Ticket list */}
        <aside className={`${showPanelOnMobile ? 'hidden lg:block' : ''}`}>
          <div className="flex gap-1 mb-3 bg-white border border-stone-200 rounded-lg p-1">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`flex-1 text-xs py-1.5 rounded-md transition-colors ${
                  filter === f.value ? 'bg-gold text-cream' : 'text-stone-600 hover:bg-gold/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {openCount > 0 && !filter && (
            <p className="text-xs text-amber-700 mb-3">
              {openCount} {openCount === 1 ? 'ticket needs' : 'tickets need'} your attention
            </p>
          )}

          {tickets === null ? (
            <Loader label="Loading tickets" />
          ) : tickets.length === 0 ? (
            <div className="text-center bg-white border border-dashed border-stone-300 rounded-xl p-8 text-sm text-stone-500">
              {filter ? 'No tickets with this status.' : isOrganizer ? 'No support tickets yet. 🎉' : 'You haven’t asked for help yet.'}
            </div>
          ) : (
            <ul className="space-y-2">
              {tickets.map((t) => {
                const needsMe = isOrganizer ? t.status === 'open' : t.status === 'answered';
                return (
                  <li key={t._id}>
                    <Link
                      to={`/support/${t._id}`}
                      className={`block rounded-xl border p-4 transition-colors ${
                        activeId === t._id
                          ? 'border-gold bg-gold/5'
                          : 'border-stone-200 bg-white hover:border-gold/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm text-ink line-clamp-1 ${needsMe ? 'font-semibold' : ''}`}>
                          {needsMe && <span className="inline-block w-2 h-2 rounded-full bg-gold mr-2 align-middle" />}
                          {t.subject}
                        </p>
                        <span className="text-[11px] text-stone-400 whitespace-nowrap">{timeAgo(t.lastActivityAt)}</span>
                      </div>
                      <p className="text-xs text-stone-500 mt-1 line-clamp-1">
                        {isOrganizer ? t.attendee?.name : t.organizer?.name} · {t.event?.title || 'Deleted event'}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <SupportStatusBadge status={t.status} role={user.role} />
                        <span className="text-[11px] text-stone-400">
                          {t.messageCount} {t.messageCount === 1 ? 'message' : 'messages'}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Detail panel */}
        <section className={`${showPanelOnMobile ? '' : 'hidden lg:block'}`}>
          {creating ? (
            <NewTicketForm onCreated={loadTickets} />
          ) : activeId ? (
            <TicketThread key={activeId} id={activeId} onChanged={loadTickets} />
          ) : (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center bg-white border border-stone-200 rounded-xl p-8">
              <p className="font-serif text-xl text-ink">Select a ticket</p>
              <p className="text-sm text-stone-500 mt-1">Pick a conversation from the list to read and reply.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function TicketThread({ id, onChanged }) {
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    getSupportTicket(id)
      .then(setTicket)
      .catch(() => setError('This ticket could not be found.'));
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [ticket?.messages?.length]);

  if (error) return <p className="text-red-600 bg-white border border-stone-200 rounded-xl p-6">{error}</p>;
  if (!ticket) return <Loader label="Loading conversation" />;

  const isOrganizer = user.role === 'organizer';
  const other = isOrganizer ? ticket.attendee : ticket.organizer;

  const send = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      setTicket(await replyToSupportTicket(id, reply));
      setReply('');
      onChanged();
    } finally {
      setSending(false);
    }
  };

  const toggleResolved = async () => {
    setTicket(await setSupportTicketStatus(id, ticket.status === 'resolved' ? 'open' : 'resolved'));
    onChanged();
  };

  return (
    <div className="bg-white border border-stone-200 rounded-xl flex flex-col min-h-[480px]">
      <header className="p-5 border-b border-stone-200">
        <Link to="/support" className="lg:hidden text-xs text-gold-dark mb-2 inline-block">
          ← All tickets
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl text-ink leading-tight">{ticket.subject}</h2>
            <p className="text-xs text-stone-500 mt-1">
              {supportCategoryLabel(ticket.category)} ·{' '}
              {ticket.event ? (
                <Link to={`/events/${ticket.event._id}`} className="text-gold-dark hover:underline">
                  {ticket.event.title}
                </Link>
              ) : (
                'Deleted event'
              )}{' '}
              · opened {new Date(ticket.createdAt).toLocaleDateString()}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              {isOrganizer ? 'Attendee' : 'Organizer'}: <span className="text-ink">{other?.name}</span>
              {isOrganizer && other?.email && <> · {other.email}</>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SupportStatusBadge status={ticket.status} role={user.role} />
            <button
              onClick={toggleResolved}
              className="text-xs px-3 py-1.5 rounded border border-gold/50 text-gold-dark hover:bg-gold/10 transition-colors"
            >
              {ticket.status === 'resolved' ? 'Reopen' : 'Mark resolved'}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[55vh] bg-beige/40">
        {ticket.messages.map((m) => {
          const mine = m.sender === user.id || m.sender?._id === user.id;
          return (
            <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                  mine ? 'bg-gold text-cream rounded-br-sm' : 'bg-white text-ink border border-stone-200 rounded-bl-sm'
                }`}
              >
                <p className={`text-[11px] mb-0.5 ${mine ? 'text-cream/75' : 'text-stone-400'}`}>
                  {mine ? 'You' : m.senderRole === 'organizer' ? `${ticket.organizer?.name} (organizer)` : ticket.attendee?.name} ·{' '}
                  {new Date(m.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
                <p className="whitespace-pre-line break-words">{m.body}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="p-4 border-t border-stone-200 flex gap-2 items-end">
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e);
          }}
          rows={2}
          maxLength={2000}
          placeholder={ticket.status === 'resolved' ? 'Replying will reopen this ticket…' : 'Write a reply…  (Ctrl+Enter to send)'}
          className="flex-1 resize-none border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold"
        />
        <button
          type="submit"
          disabled={sending || !reply.trim()}
          className="px-4 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark disabled:opacity-50 transition-colors"
        >
          {sending ? 'Sending…' : 'Send'}
        </button>
      </form>
    </div>
  );
}

function NewTicketForm({ onCreated }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [events, setEvents] = useState(null);
  const [form, setForm] = useState({ eventId: params.get('event') || '', category: 'general', subject: '', message: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Events the attendee is registered for, plus the one they came from (if any).
  useEffect(() => {
    myRegistrations()
      .then((regs) => {
        const seen = new Map();
        regs.forEach((r) => r.event && seen.set(r.event._id, r.event));
        setEvents([...seen.values()]);
      })
      .catch(() => setEvents([]));
  }, []);

  const preselectedTitle = params.get('title');
  const options = events || [];
  const hasPreselected = form.eventId && !options.some((e) => e._id === form.eventId);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const ticket = await createSupportTicket(form);
      onCreated();
      navigate(`/support/${ticket._id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send your request');
    } finally {
      setSubmitting(false);
    }
  };

  const input = 'w-full border border-stone-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gold bg-white';

  return (
    <form onSubmit={submit} className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
      <Link to="/support" className="lg:hidden text-xs text-gold-dark inline-block">
        ← All tickets
      </Link>
      <div>
        <h2 className="font-serif text-2xl text-ink">New support request</h2>
        <p className="text-sm text-stone-500">The event’s organizer will get your message and can reply here.</p>
      </div>

      <label className="block">
        <span className="text-xs uppercase tracking-wide text-stone-500">Event</span>
        {events === null ? (
          <p className="text-sm text-stone-400 mt-1">Loading your events…</p>
        ) : (
          <select required value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} className={`${input} mt-1`}>
            <option value="" disabled>
              Choose an event
            </option>
            {hasPreselected && <option value={form.eventId}>{preselectedTitle || 'Selected event'}</option>}
            {options.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>
        )}
        {events?.length === 0 && !hasPreselected && (
          <span className="text-xs text-stone-500 mt-1 block">
            You haven’t registered for any events yet — open an event and use “Contact organizer”.
          </span>
        )}
      </label>

      <label className="block">
        <span className="text-xs uppercase tracking-wide text-stone-500">Topic</span>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`${input} mt-1`}>
          {SUPPORT_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-xs uppercase tracking-wide text-stone-500">Subject</span>
        <input
          required
          maxLength={120}
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="e.g. I didn’t receive my QR ticket"
          className={`${input} mt-1`}
        />
      </label>

      <label className="block">
        <span className="text-xs uppercase tracking-wide text-stone-500">Message</span>
        <textarea
          required
          rows={6}
          maxLength={2000}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Describe the problem or question in as much detail as you can."
          className={`${input} mt-1 resize-y`}
        />
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Link to="/support" className="px-4 py-2 text-sm text-stone-600 rounded-lg hover:bg-stone-100">
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Sending…' : 'Send request'}
        </button>
      </div>
    </form>
  );
}
