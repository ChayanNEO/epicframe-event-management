// Pictures every account starts with, by role. Admins (no allotted picture) get their initial.
const DEFAULT_AVATARS = { attendee: '/attendee.jpg', organizer: '/organizer.jpg' };

// The photo to show for a user: their own upload if they've added one, otherwise the allotted default.
export const avatarSrcFor = (user) => user?.avatar || DEFAULT_AVATARS[user?.role] || null;

export default function Avatar({ user, className = 'w-10 h-10', textClassName = 'text-base' }) {
  const src = avatarSrcFor(user);
  if (src) {
    return <img src={src} alt="" className={`${className} rounded-full object-cover`} />;
  }
  return (
    <div className={`${className} ${textClassName} rounded-full flex items-center justify-center bg-gold text-cream font-semibold select-none`}>
      {user?.name?.[0]?.toUpperCase() || '?'}
    </div>
  );
}
