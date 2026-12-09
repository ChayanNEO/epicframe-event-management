import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchChat, requestHuman, sendChatMessage, startChat } from '../../api/chat';
import ChatText from './ChatText.jsx';

// Floating live-chat assistant. AI answers stream in token by token; when the chat is
// handed to the EpicFrame team, admin replies arrive by polling.

const STORE_KEY = 'ef-chat';
const NEO_AVATAR = '/neo-avatar.jpg';
const SUGGESTIONS = ['What events are coming up?', 'How do refunds work?', 'Where is my ticket QR?', 'Talk to a human'];

const loadStored = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) || null;
  } catch {
    return null;
  }
};

export default function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState(loadStored); // { id, token }
  const [session, setSession] = useState(null); // { mode, reference, transcript }
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false); // waiting for / streaming an AI reply
  const [streaming, setStreaming] = useState(''); // the AI reply as it streams
  const [status, setStatus] = useState(''); // "Searching events…"
  const [error, setError] = useState(null); // { message, canEscalate }
  const [askEmail, setAskEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [unread, setUnread] = useState(0);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const seenRef = useRef(0);

  const remember = (c) => {
    setChat(c);
    if (c) localStorage.setItem(STORE_KEY, JSON.stringify(c));
    else localStorage.removeItem(STORE_KEY);
  };

  const begin = useCallback(async () => {
    const res = await startChat();
    const c = { id: res.session.id, token: res.token };
    remember(c);
    setSession(res.session);
    return c;
  }, []);

  // Open: resume the stored chat, or start a new one.
  useEffect(() => {
    if (!open || session) return;
    (async () => {
      try {
        if (chat) setSession(await fetchChat(chat));
        else await begin();
      } catch {
        try {
          await begin();
        } catch {
          setError({ message: 'Chat is unavailable right now. Please try again later.' });
        }
      }
    })();
  }, [open, session, chat, begin]);

  // While handed to a human, poll for admin replies (faster while the panel is open).
  useEffect(() => {
    if (!chat || session?.mode !== 'human' || busy) return undefined;
    const tick = async () => {
      try {
        const fresh = await fetchChat(chat);
        setSession(fresh);
      } catch {
        /* keep trying */
      }
    };
    const t = setInterval(tick, open ? 4000 : 15000);
    return () => clearInterval(t);
  }, [chat, session?.mode, open, busy]);

  // Unread badge for messages that arrive while closed.
  useEffect(() => {
    const count = session?.transcript?.length || 0;
    if (open) {
      seenRef.current = count;
      setUnread(0);
    } else if (seenRef.current && count > seenRef.current) {
      setUnread(count - seenRef.current);
    }
  }, [session?.transcript?.length, open]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [session?.transcript?.length, streaming, status, error, open, askEmail]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const appendLocal = (msg) =>
    setSession((s) => ({ ...s, transcript: [...(s?.transcript || []), { id: `local-${Date.now()}`, createdAt: new Date().toISOString(), ...msg }] }));

  const talkToHuman = async (withEmail) => {
    setError(null);
    try {
      const fresh = await requestHuman(chat, withEmail ? { email: withEmail } : {});
      setSession(fresh);
      setAskEmail(false);
    } catch (err) {
      if (err.response?.data?.needsEmail) setAskEmail(true);
      else setError({ message: err.response?.data?.message || 'Could not reach our team. Please try again.' });
    }
  };

  const send = async (raw) => {
    const text = raw.trim();
    if (!text || busy || !chat) return;
    if (text === 'Talk to a human' && session?.mode !== 'human') {
      setInput('');
      return talkToHuman();
    }
    setInput('');
    setError(null);
    appendLocal({ role: 'user', text });
    setBusy(true);
    setStreaming('');
    setStatus('');

    const controller = new AbortController();
    abortRef.current = controller;
    let finalSession = null;
    try {
      const json = await sendChatMessage(
        chat,
        text,
        (type, data) => {
          if (type === 'delta') {
            setStatus('');
            setStreaming((s) => s + data.text);
          } else if (type === 'status') setStatus(data.text);
          else if (type === 'reset') setStreaming('');
          else if (type === 'error') setError(data);
          else if (type === 'done') finalSession = data.session;
        },
        controller.signal
      );
      if (json?.session) finalSession = json.session; // human mode: stored for the admin
      if (finalSession) setSession(finalSession);
    } catch (err) {
      if (err.name !== 'AbortError') {
        if (err.status === 404) {
          remember(null);
          setSession(null);
        }
        setError({ message: err.message, canEscalate: err.status !== 429 });
      }
    } finally {
      setBusy(false);
      setStreaming('');
      setStatus('');
      abortRef.current = null;
    }
  };

  const newChat = async () => {
    abortRef.current?.abort();
    setError(null);
    setAskEmail(false);
    setSession(null);
    remember(null);
    seenRef.current = 0;
  };

  // Admins answer chats from the dashboard instead.
  if (user?.role === 'admin') return null;

  const human = session?.mode === 'human';
  const transcript = session?.transcript || [];

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close chat with NEO' : 'Chat with NEO'}
        title={open ? undefined : 'Chat with NEO'}
        aria-expanded={open}
        className="fixed bottom-5 right-5 z-[65] w-12 h-12 rounded-full bg-gradient-to-br from-gold to-gold-dark text-cream shadow-lg ring-[3px] ring-white hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <>
            <img src={NEO_AVATAR} alt="" className="ef-pixel w-full h-full rounded-full object-cover" />
            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-white" />
          </>
        )}
        {!open && unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[11px] font-semibold flex items-center justify-center">{unread}</span>
        )}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Chat with NEO"
          className="ef-pop fixed z-[65] bottom-20 right-3 left-3 sm:left-auto sm:right-5 sm:w-[380px] h-[min(600px,calc(100vh-8rem))] bg-cream rounded-2xl shadow-2xl border border-gold/20 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="bg-gradient-to-r from-gold-dark to-gold text-cream px-4 py-3 flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-full bg-cream/15 flex items-center justify-center flex-shrink-0">
              {human ? (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
              ) : (
                <img src={NEO_AVATAR} alt="NEO" className="ef-pixel w-full h-full rounded-full object-cover border-2 border-cream/70" />
              )}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-gold-dark" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{human ? 'EpicFrame Team' : 'NEO'}</p>
              <p className="text-[11px] text-cream/75 truncate">
                {human ? `Connected to a person${session?.reference ? ` · ref ${session.reference}` : ''}` : 'EpicFrame’s AI assistant · replies instantly'}
              </p>
            </div>
            <button onClick={newChat} title="Start a new chat" aria-label="Start a new chat" className="p-1.5 rounded-full hover:bg-cream/15">
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
              </svg>
            </button>
          </header>

          {/* Messages */}
          <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-4 space-y-3" aria-live="polite">
            {!session && !error && <p className="text-center text-xs text-stone-400 py-8">Connecting…</p>}

            {transcript.map((m) =>
              m.role === 'system' ? (
                <p key={m.id} className="text-center text-[11px] text-stone-500 bg-white/70 border border-stone-200 rounded-full px-3 py-1 mx-auto w-fit max-w-[90%]">
                  {m.text}
                </p>
              ) : (
                <Bubble key={m.id} role={m.role} authorName={m.authorName} onNavigate={() => setOpen(false)}>
                  {m.text}
                </Bubble>
              )
            )}

            {transcript.length === 1 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="text-xs px-3 py-1.5 rounded-full border border-gold/40 text-gold-dark bg-white hover:bg-gold/10 transition-colors">
                    {s}
                  </button>
                ))}
              </div>
            )}

            {busy && streaming && (
              <Bubble role="assistant" onNavigate={() => setOpen(false)}>
                {streaming}
              </Bubble>
            )}
            {busy && !streaming && (
              <div className="flex items-end gap-2">
                <NeoFace />
                <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-sm">
                  <span className="ef-typing" aria-label="NEO is typing">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
                {status && <span className="text-[11px] text-stone-500">{status}</span>}
              </div>
            )}

            {error && (
              <div role="alert" className="text-xs bg-red-50 border border-red-200 text-red-700 rounded-xl px-3 py-2">
                <p>{error.message}</p>
                {error.canEscalate && !human && chat && (
                  <button onClick={() => talkToHuman()} className="mt-1.5 font-medium underline">
                    Talk to a person instead
                  </button>
                )}
              </div>
            )}

            {askEmail && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  talkToHuman(email);
                }}
                className="bg-white border border-gold/30 rounded-xl p-3 space-y-2"
              >
                <p className="text-xs text-stone-600">What email can our team reply to? (Or log in and try again.)</p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 min-w-0 border border-stone-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:border-gold"
                  />
                  <button className="px-3 py-1.5 text-sm bg-gold text-cream rounded-lg hover:bg-gold-dark">Connect</button>
                </div>
              </form>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-stone-200 bg-white px-3 py-2.5"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={2000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder={human ? 'Message the EpicFrame team…' : 'Ask NEO anything about EpicFrame…'}
                disabled={!session}
                className="flex-1 resize-none max-h-28 border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-gold disabled:bg-stone-50"
              />
              <button
                type="submit"
                disabled={busy || !input.trim() || !session}
                aria-label="Send"
                className="w-10 h-10 rounded-full bg-gold text-cream flex items-center justify-center hover:bg-gold-dark disabled:opacity-40 transition-colors flex-shrink-0"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
                  <path d="M3.4 20.4l17.5-7.5a1 1 0 0 0 0-1.8L3.4 3.6a1 1 0 0 0-1.4 1.2L4.5 12l-2.5 7.2a1 1 0 0 0 1.4 1.2z" />
                </svg>
              </button>
            </div>
            <div className="flex justify-between items-center mt-1.5 px-1">
              <span className="text-[10px] text-stone-400">{human ? 'A person from our team will reply here' : 'NEO is an AI and can make mistakes · don’t share card details'}</span>
              {!human && session && (
                <button type="button" onClick={() => talkToHuman()} className="text-[11px] text-gold-dark hover:underline">
                  Talk to a human
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </>
  );
}

function NeoFace() {
  return <img src={NEO_AVATAR} alt="NEO" className="ef-pixel w-7 h-7 rounded-full object-cover flex-shrink-0 border border-gold/30" />;
}

function Bubble({ role, authorName, children, onNavigate }) {
  const mine = role === 'user';
  const admin = role === 'admin';
  return (
    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
      {role === 'assistant' && <NeoFace />}
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm break-words ${
          mine
            ? 'bg-gold text-cream rounded-br-sm'
            : admin
              ? 'bg-emerald-50 border border-emerald-200 text-ink rounded-bl-sm'
              : 'bg-white border border-stone-200 text-ink rounded-bl-sm'
        }`}
      >
        {admin && <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-0.5">{authorName || 'EpicFrame team'}</p>}
        {mine ? <p className="whitespace-pre-wrap">{children}</p> : <ChatText text={children} onNavigate={onNavigate} />}
      </div>
    </div>
  );
}
