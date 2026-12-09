const Event = require('../models/Event');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');

const ensureOwner = (event, user) => String(event.organizer) === String(user._id);

async function notifyScheduleChange(event, summary) {
  const registrations = await Registration.find({ event: event._id, status: 'confirmed' }).populate(
    'attendee',
    'email'
  );
  await Promise.all(
    registrations.map((r) =>
      notify({
        userId: r.attendee._id,
        email: r.attendee.email,
        eventId: event._id,
        type: 'schedule_change',
        message: `Schedule update for "${event.title}": ${summary}`,
        emailSubject: `Schedule update: ${event.title}`,
      })
    )
  );
}

const addAgendaItem = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  const { sessionTitle, speaker, startTime, endTime } = req.body;
  if (!sessionTitle || !startTime || !endTime) {
    return res.status(400).json({ message: 'sessionTitle, startTime and endTime are required' });
  }
  event.agenda.push({ sessionTitle, speaker, startTime, endTime });
  await event.save();
  await notifyScheduleChange(event, `session "${sessionTitle}" added`);
  res.status(201).json(event.agenda);
});

const updateAgendaItem = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  const item = event.agenda.id(req.params.itemId);
  if (!item) return res.status(404).json({ message: 'Agenda item not found' });

  ['sessionTitle', 'speaker', 'startTime', 'endTime'].forEach((field) => {
    if (req.body[field] !== undefined) item[field] = req.body[field];
  });
  await event.save();
  await notifyScheduleChange(event, `session "${item.sessionTitle}" updated`);
  res.json(event.agenda);
});

const deleteAgendaItem = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  const item = event.agenda.id(req.params.itemId);
  if (!item) return res.status(404).json({ message: 'Agenda item not found' });
  const title = item.sessionTitle;
  item.deleteOne();
  await event.save();
  await notifyScheduleChange(event, `session "${title}" cancelled`);
  res.json(event.agenda);
});

module.exports = { addAgendaItem, updateAgendaItem, deleteAgendaItem };
