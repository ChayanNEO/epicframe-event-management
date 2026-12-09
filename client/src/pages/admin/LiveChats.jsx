import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Loader from '../../components/Loader.jsx';
import { adminGetChat, adminListChats, adminReplyChat, adminResolveChat } from '../../api/chat';

// Admin inbox for chats the AI assistant (or the visitor) handed to a human.
const FILTERS = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'all', label: 'All' },
];
const URGENCY = { high: 'bg-red-100 text-red-700', normal: 'bg-amber-100 text-amber-800', low: 'bg-stone-100 text-stone-600' };

const ago = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(d).toLocaleDateString();
};

export default function LiveChats() {
  const { id } = useParams();
  const [filter, setFilter] = useState('waiting');
  const [chats, setChats] = useState(null);

  const load = () => adminListChats(filter).then(setChats).catch(() => setChats([]));

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-3xl font-serif tracking-wide text-ink">Live chats</h1>
      <p className="text-sm text-stone-500 mt-1 mb-6">Conversations NEO, the AI assistant, handed to the team, or where a visitor asked for a person.</p>

      <div className="grid lg:grid-cols-[minmax(0,340px)_1fr] gap-5">
        <aside className={id ? 'hidden lg:block' : ''}>
          <div className="flex gap-1 mb-3 bg-white border border-stone-200 rounded-lg p-1">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`flex-1 text-xs py-1.5 rounded-md transition-colors ${filter === f.value ? 'bg-gold text-cream' : 'text-stone-600 hover:bg-gold/10'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {chats === null ? (
            <Loader label="Loading chats" />
          ) : chats.length === 0 ? (
            <div className="text-center bg-white border border-dashed border-stone-300 rounded-xl p-8 text-sm text-stone-500">
              {filter === 'waiting' ? 'No one is waiting. 🎉' : 'No chats here yet.'}
            </div>
          ) : (
            <ul className="space-y-2">
              {chats.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/admin/chats/${c.id}`}
                    className={`block rounded-xl border p-3.5 transition-colors ${id === c.id ? 'border-gold bg-gold/5' : 'border-stone-200 bg-white hover:border-gold/50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-ink truncate">
                        {c.mode === 'human' && <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-2 align-middle" />}
                        {c.user?.name || c.contactEmail || 'Visitor'}
                      </p>
                      <span className="text-[11px] text-stone-400 whitespace-nowrap">{ago(c.lastActivityAt)}</span>
                    </div>
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">{c.escalation?.summary}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded ${URGENCY[c.escalation?.urgency] || URGENCY.normal}`}>
                        {c.escalation?.urgency}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-gold/10 text-gold-dark">{c.escalation?.category}</span>
                      <span className="text-[10px] text-stone-400 font-mono">{c.escalation?.reference}</span>
                      {c.escalation?.unreadForAdmin > 0 && (
                        <span className="ml-auto text-[10px] font-semibold bg-red-500 text-white rounded-full px-1.5">{c.escalation.unreadForAdmin} new</span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section className={id ? '' : 'hidden lg:block'}>
          {id ? (
            <ChatThread key={id} id={id} onChanged={load} />
          ) : (
            <div className="min-h-[360px] h-full flex flex-col items-center justify-center text-center bg-white border border-stone-200 rounded-xl p-8">
              <p className="font-serif text-xl text-ink">Select a chat</p>
              <p className="text-sm text-stone-500 mt-1">Replies appear instantly in the visitor’s chat window.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ChatThread({ id, onChanged }) {
  const [chat, setChat] = useState(null);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    const load = () =>
      adminGetChat(id)
        .then(setChat)
        .catch(() => setError('This chat could not be found.'));
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [chat?.transcript?.length]);

  if (error) return <p className="text-red-600 bg-white border border-stone-200 rounded-xl p-6">{error}</p>;
  if (!chat) return <Loader label="Loading conversation" />;

  const send = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      setChat(await adminReplyChat(id, reply));
      setReply('');
      onChanged();
    } finally {
      setSending(false);
    }
  };

  const resolve = async () => {
    setChat(await adminResolveChat(id));
    onChanged();
  };

  return (
    <div className="bg-white border border-stone-200 rounded-xl flex flex-col min-h-[520px]">
      <header className="p-5 border-b border-stone-200">
        <Link to="/admin/chats" className="lg:hidden text-xs text-gold-dark mb-2 inline-block">
          ← All chats
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl text-ink leading-tight">{chat.user?.name || chat.contactEmail || 'Visitor'}</h2>
            <p className="text-xs text-stone-500 mt-1">
              {chat.user ? `${chat.user.email} · ${chat.user.role}` : chat.contactEmail ? `Not logged in · reply-to ${chat.contactEmail}` : 'Not logged in'}
            </p>
            <p className="text-xs text-stone-500 mt-0.5">
              Ref <span className="font-mono text-ink">{chat.escalation?.reference}</span> ·{' '}
              {chat.escalation?.source === 'visitor' ? 'visitor pressed “Talk to a human”' : 'handed over by NEO'} · {ago(chat.escalation?.escalatedAt)}
            </p>
          </div>
          {chat.mode === 'human' ? (
            <button onClick={resolve} className="text-xs px-3 py-1.5 rounded border border-gold/50 text-gold-dark hover:bg-gold/10">
              Mark resolved
            </button>
          ) : (
            <span className="text-[11px] uppercase tracking-wider px-2 py-1 rounded-full bg-emerald-100 text-emerald-800">Resolved · NEO is back</span>
          )}
        </div>
        {chat.escalation?.summary && (
          <div className="mt-3 text-sm bg-beige/70 rounded-lg p-3">
            <p className="text-[10px] uppercase tracking-wider text-stone-500 mb-1">
              Summary · {chat.escalation.category} · {chat.escalation.urgency} urgency
            </p>
            <p className="text-stone-700">{chat.escalation.summary}</p>
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[55vh] bg-beige/40">
        {chat.transcript.map((m) =>
          m.role === 'system' ? (
            <p key={m.id} className="text-center text-[11px] text-stone-500">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className={`flex ${m.role === 'admin' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                  m.role === 'admin'
                    ? 'bg-gold text-cream rounded-br-sm'
                    : m.role === 'assistant'
                      ? 'bg-stone-100 text-stone-700 border border-stone-200 rounded-bl-sm'
                      : 'bg-white text-ink border border-stone-200 rounded-bl-sm'
                }`}
              >
                <p className={`text-[11px] mb-0.5 ${m.role === 'admin' ? 'text-cream/75' : 'text-stone-400'}`}>
                  {m.role === 'admin' ? m.authorName || 'Admin' : m.role === 'assistant' ? 'NEO (AI)' : 'Visitor'} ·{' '}
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="whitespace-pre-line break-words">{m.text}</p>
              </div>
            </div>
          )
        )}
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
          placeholder={chat.mode === 'human' ? 'Reply to the visitor…  (Ctrl+Enter to send)' : 'Replying reopens this chat with the team…'}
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
