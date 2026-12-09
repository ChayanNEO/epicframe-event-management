import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getEvent, createEvent, updateEvent, addAgendaItem, deleteAgendaItem } from '../../api/events';
import { EVENT_CATEGORIES } from '../../constants/eventCategories';
import EventBanner from '../../components/EventBanner.jsx';

const emptyTicket = { name: '', price: 0, quantity: 0 };
const emptyAgendaItem = { sessionTitle: '', speaker: '', startTime: '', endTime: '' };

export default function EventForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'birthday',
    otherCategoryDetail: '',
    date: '',
    time: '',
    venue: '',
    ticketTypes: [emptyTicket],
  });
  const [banner, setBanner] = useState(null);
  const [existingBanner, setExistingBanner] = useState('');
  const [agenda, setAgenda] = useState([]);
  const [newAgendaItem, setNewAgendaItem] = useState(emptyAgendaItem);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    getEvent(id).then((event) => {
      setForm({
        title: event.title,
        description: event.description,
        category: event.category,
        otherCategoryDetail: event.otherCategoryDetail || '',
        date: event.date.slice(0, 10),
        time: event.time,
        venue: event.venue,
        ticketTypes: event.ticketTypes.length ? event.ticketTypes : [emptyTicket],
      });
      setAgenda(event.agenda);
      setExistingBanner(event.bannerImage || '');
    });
  }, [id, isEdit]);

  const updateTicket = (idx, key, value) => {
    setForm((f) => {
      const ticketTypes = [...f.ticketTypes];
      ticketTypes[idx] = { ...ticketTypes[idx], [key]: value };
      return { ...f, ticketTypes };
    });
  };

  const addTicketRow = () => setForm((f) => ({ ...f, ticketTypes: [...f.ticketTypes, emptyTicket] }));
  const removeTicketRow = (idx) =>
    setForm((f) => ({ ...f, ticketTypes: f.ticketTypes.filter((_, i) => i !== idx) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (key === 'ticketTypes') {
          data.append(key, JSON.stringify(value.filter((t) => t.name)));
        } else {
          data.append(key, value);
        }
      });
      if (banner) data.append('banner', banner);

      const saved = isEdit ? await updateEvent(id, data) : await createEvent(data);
      navigate(isEdit ? '/organizer' : `/organizer/events/${saved._id}/edit`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddAgenda = async () => {
    if (!newAgendaItem.sessionTitle || !newAgendaItem.startTime || !newAgendaItem.endTime) return;
    const updated = await addAgendaItem(id, newAgendaItem);
    setAgenda(updated);
    setNewAgendaItem(emptyAgendaItem);
  };

  const handleRemoveAgenda = async (itemId) => {
    const updated = await deleteAgendaItem(id, itemId);
    setAgenda(updated);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-ink mb-6">{isEdit ? 'Edit event' : 'Create event'}</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm" />
        <textarea required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm">
          {EVENT_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        {form.category === 'other' && (
          <textarea
            required
            placeholder="Tell us about the event…"
            value={form.otherCategoryDetail}
            onChange={(e) => setForm({ ...form, otherCategoryDetail: e.target.value })}
            className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm"
          />
        )}
        <div className="flex gap-3">
          <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="flex-1 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" />
          <input required type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className="flex-1 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" />
        </div>
        <input required placeholder="Venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className="w-full border border-stone-300 rounded-lg px-3 py-2 text-sm" />
        <div>
          <label className="text-sm font-medium text-stone-700">
            Banner image <span className="font-normal text-stone-400">(optional)</span>
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setBanner(e.target.files[0])}
            className="block mt-1 text-sm text-stone-600 cursor-pointer file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-gold file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-gold-dark file:transition-colors"
          />
          {!banner && !existingBanner && (
            <div className="mt-3">
              <p className="text-xs text-stone-500 mb-2">
                No image? We'll generate a banner from your event name. Preview:
              </p>
              <div className="h-36 max-w-sm rounded-lg overflow-hidden border border-stone-200">
                <EventBanner event={{ title: form.title, category: form.category }} size="sm" />
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="text-sm font-medium text-stone-700 mb-2">Ticket types</p>
          <div className="flex gap-2 mb-1 text-xs font-medium text-stone-500">
            <span className="flex-1 min-w-0">Ticket name</span>
            <span className="w-20 sm:w-24">Price (₹)</span>
            <span className="w-16 sm:w-24">Quantity</span>
            <span className="w-7" />
          </div>
          {form.ticketTypes.map((t, idx) => (
            <div key={idx} className="flex gap-2 mb-2">
              <input placeholder="e.g. General" value={t.name} onChange={(e) => updateTicket(idx, 'name', e.target.value)} className="flex-1 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" />
              <input type="number" min={0} placeholder="0" value={t.price} onChange={(e) => updateTicket(idx, 'price', Number(e.target.value))} className="w-20 sm:w-24 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" />
              <input type="number" min={0} placeholder="0" value={t.quantity} onChange={(e) => updateTicket(idx, 'quantity', Number(e.target.value))} className="w-16 sm:w-24 min-w-0 border border-stone-300 rounded-lg px-3 py-2 text-sm" />
              <button type="button" onClick={() => removeTicketRow(idx)} className="w-7 shrink-0 text-red-600 text-sm cursor-pointer hover:text-red-800" aria-label="Remove ticket type">✕</button>
            </div>
          ))}
          <button type="button" onClick={addTicketRow} className="text-gold-dark text-sm font-medium cursor-pointer hover:text-gold hover:underline">
            + Add ticket type
          </button>
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button type="submit" disabled={submitting} className="w-full bg-gold text-white rounded-lg py-2 text-sm font-medium hover:bg-gold-dark disabled:opacity-50">
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create event'}
        </button>
      </form>

      {isEdit && (
        <div className="mt-10">
          <h2 className="text-xl font-semibold text-ink mb-3">Agenda</h2>
          <ul className="space-y-2 mb-4">
            {agenda.map((item) => (
              <li key={item._id} className="border border-stone-200 rounded-lg p-3 flex justify-between items-start">
                <div>
                  <p className="font-medium text-ink">{item.sessionTitle}</p>
                  <p className="text-sm text-stone-500">
                    {item.startTime}–{item.endTime} {item.speaker && `• ${item.speaker}`}
                  </p>
                </div>
                <button onClick={() => handleRemoveAgenda(item._id)} className="text-red-600 text-sm">Remove</button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input placeholder="Session title" value={newAgendaItem.sessionTitle} onChange={(e) => setNewAgendaItem({ ...newAgendaItem, sessionTitle: e.target.value })} className="flex-1 min-w-[160px] border border-stone-300 rounded-lg px-3 py-2 text-sm" />
            <input placeholder="Speaker" value={newAgendaItem.speaker} onChange={(e) => setNewAgendaItem({ ...newAgendaItem, speaker: e.target.value })} className="flex-1 min-w-[120px] border border-stone-300 rounded-lg px-3 py-2 text-sm" />
            <input type="time" value={newAgendaItem.startTime} onChange={(e) => setNewAgendaItem({ ...newAgendaItem, startTime: e.target.value })} className="border border-stone-300 rounded-lg px-3 py-2 text-sm" />
            <input type="time" value={newAgendaItem.endTime} onChange={(e) => setNewAgendaItem({ ...newAgendaItem, endTime: e.target.value })} className="border border-stone-300 rounded-lg px-3 py-2 text-sm" />
            <button type="button" onClick={handleAddAgenda} className="bg-gold text-white rounded-lg px-3 py-2 text-sm font-medium">
              Add session
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
