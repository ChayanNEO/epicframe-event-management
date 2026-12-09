// Status reads differently depending on who is looking: "open" means the organizer owes a
// reply, "answered" means the attendee does.
const LABELS = {
  organizer: { open: 'Needs reply', answered: 'Awaiting attendee', resolved: 'Resolved' },
  attendee: { open: 'Waiting for organizer', answered: 'Organizer replied', resolved: 'Resolved' },
};

const STYLES = {
  open: 'bg-amber-100 text-amber-800',
  answered: 'bg-gold/10 text-gold-dark',
  resolved: 'bg-emerald-100 text-emerald-800',
};

export default function SupportStatusBadge({ status, role }) {
  const label = LABELS[role === 'organizer' ? 'organizer' : 'attendee'][status] || status;
  return (
    <span className={`inline-block text-[11px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-full ${STYLES[status]}`}>
      {label}
    </span>
  );
}
