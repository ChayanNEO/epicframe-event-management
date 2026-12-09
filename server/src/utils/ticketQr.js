const crypto = require('crypto');
const QRCode = require('qrcode');

// Tickets are verified by URL: /verify/<registrationId>?sig=<hmac>. The signature stops
// anyone from forging a ticket or walking through ids to read other people's tickets.
const secret = () => process.env.TICKET_SECRET || process.env.JWT_SECRET || 'dev-ticket-secret';

function ticketSignature(registrationId) {
  return crypto.createHmac('sha256', secret()).update(String(registrationId)).digest('hex').slice(0, 24);
}

function isValidSignature(registrationId, sig) {
  if (typeof sig !== 'string' || sig.length !== 24) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ticketSignature(registrationId)));
}

// The site the visitor is using, so the QR opens the same deployment that issued it.
function siteOrigin(req) {
  const origin = req.get('origin');
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, '');
  if (process.env.CLIENT_URL) return process.env.CLIENT_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function verifyUrl(req, registrationId) {
  return `${siteOrigin(req)}/verify/${registrationId}?sig=${ticketSignature(registrationId)}`;
}

async function attachQr(req, registration) {
  registration.qrCode = await QRCode.toDataURL(verifyUrl(req, registration._id), {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 360,
    color: { dark: '#10131f', light: '#ffffff' },
  });
  registration.qrVersion = 2;
}

module.exports = { ticketSignature, isValidSignature, verifyUrl, attachQr };
