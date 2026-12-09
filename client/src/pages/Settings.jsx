import { useAuth } from '../context/AuthContext.jsx';

export default function Settings() {
  const { user } = useAuth();
  const avatarSrc = user?.role === 'organizer' ? '/organizer.jpg' : '/attendee.jpg';

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-ink mb-6">Settings</h1>

      <div className="flex items-center gap-4 border border-stone-200 rounded-xl p-5">
        <img src={avatarSrc} alt="" className="w-16 h-16 rounded-full object-cover border-2 border-gold-light" />
        <div>
          <p className="font-semibold text-ink">{user.name}</p>
          <p className="text-sm text-stone-500">{user.email}</p>
          <span className="inline-block text-xs font-medium uppercase tracking-wide text-gold bg-gold/10 px-2 py-0.5 rounded-full mt-1">
            {user.role}
          </span>
        </div>
      </div>

      <div className="mt-6 border border-stone-200 rounded-xl p-5 space-y-3">
        <p className="text-sm font-medium text-stone-700">Account</p>
        <p className="text-sm text-stone-500">
          Profile editing, password changes, and notification preferences aren't available yet — reach
          out to support if you need something changed in the meantime.
        </p>
      </div>
    </div>
  );
}
