import { Link } from 'react-router-dom';

// Renders the small subset of markdown the assistant uses — [links](/path), **bold**,
// "- " bullets and line breaks — as React elements. Nothing is injected as HTML.
const TOKEN = /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g;

function inline(text, keyBase, onNavigate) {
  return text.split(TOKEN).map((part, i) => {
    const key = `${keyBase}-${i}`;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) return <ChatLink key={key} href={link[2]} label={link[1]} onNavigate={onNavigate} />;
    if (/^https?:\/\//.test(part)) return <ChatLink key={key} href={part} label={part} onNavigate={onNavigate} />;
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (bold) return <strong key={key}>{bold[1]}</strong>;
    return part;
  });
}

function ChatLink({ href, label, onNavigate }) {
  const cls = 'underline underline-offset-2 decoration-current/40 hover:decoration-current font-medium';
  if (href.startsWith('/') && !href.startsWith('//')) {
    return (
      <Link to={href} onClick={onNavigate} className={cls}>
        {label}
      </Link>
    );
  }
  if (/^https?:\/\//.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={cls}>
        {label}
      </a>
    );
  }
  return label; // anything else (javascript:, data:, …) is shown as plain text
}

export default function ChatText({ text, onNavigate }) {
  const lines = text.split('\n');
  const blocks = [];
  let list = null;
  lines.forEach((line, i) => {
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      if (!list) {
        list = [];
        blocks.push({ type: 'list', items: list, key: `l${i}` });
      }
      list.push({ text: bullet[1], key: `li${i}` });
      return;
    }
    list = null;
    blocks.push({ type: 'line', text: line, key: `p${i}` });
  });

  return blocks.map((b) =>
    b.type === 'list' ? (
      <ul key={b.key} className="list-disc pl-4 my-1 space-y-0.5">
        {b.items.map((it) => (
          <li key={it.key}>{inline(it.text, it.key, onNavigate)}</li>
        ))}
      </ul>
    ) : b.text.trim() === '' ? (
      <div key={b.key} className="h-2" />
    ) : (
      <p key={b.key}>{inline(b.text, b.key, onNavigate)}</p>
    )
  );
}
