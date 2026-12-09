import { useEffect, useState } from 'react';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../../api/events';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => listNotifications().then(setNotifications).finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const handleRead = async (id) => {
    await markNotificationRead(id);
    load();
  };

  const handleReadAll = async () => {
    await markAllNotificationsRead();
    load();
  };

  if (loading) return <div className="p-8 text-center text-stone-500">Loading…</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-ink">Notifications</h1>
        {notifications.some((n) => !n.read) && (
          <button onClick={handleReadAll} className="text-sm text-gold-dark font-medium">
            Mark all read
          </button>
        )}
      </div>
      {notifications.length === 0 ? (
        <p className="text-stone-500">No notifications yet.</p>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => (
            <li
              key={n._id}
              onClick={() => !n.read && handleRead(n._id)}
              className={`border rounded-lg p-3 cursor-pointer ${
                n.read ? 'border-stone-200 bg-white' : 'border-gold/40 bg-gold/10'
              }`}
            >
              <p className="text-sm text-stone-700">{n.message}</p>
              <p className="text-xs text-stone-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
