import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { listAnnouncements, postAnnouncement } from '../../api/events';

export default function Announcements() {
  const { id } = useParams();
  const [announcements, setAnnouncements] = useState([]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = () => listAnnouncements(id).then(setAnnouncements);

  useEffect(() => {
    load();
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    try {
      await postAnnouncement(id, message);
      setMessage('');
      load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-ink mb-6">Announcements</h1>
      <form onSubmit={handleSubmit} className="flex gap-2 mb-6">
        <input
          placeholder="Post an update to registered attendees…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="flex-1 border border-stone-300 rounded-lg px-3 py-2 text-sm"
        />
        <button disabled={submitting} className="bg-gold text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50">
          Post
        </button>
      </form>
      <ul className="space-y-2">
        {announcements.map((a) => (
          <li key={a._id} className="border border-stone-200 rounded-lg p-3">
            <p className="text-sm text-stone-700">{a.message}</p>
            <p className="text-xs text-stone-400 mt-1">{new Date(a.createdAt).toLocaleString()}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
