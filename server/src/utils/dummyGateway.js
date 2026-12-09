const crypto = require('crypto');

// A stand-in payment gateway. It validates input like a real one would and supports
// test values that force a decline, but never moves money and never stores card data.
const DECLINED_CARDS = new Set(['4000000000000002']);
const DECLINED_UPI = new Set(['fail@upi']);
const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank'];

class PaymentError extends Error {
  constructor(message, status = 402) {
    super(message);
    this.status = status;
  }
}

function luhn(number) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let d = Number(number[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function cardBrand(number) {
  if (/^4/.test(number)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'Mastercard';
  if (/^3[47]/.test(number)) return 'Amex';
  if (/^(60|65|81|82|508)/.test(number)) return 'RuPay';
  return 'Card';
}

function charge({ amount, method, card, upiId, bank }) {
  if (amount === 0) {
    return { method: 'free', amount: 0, display: 'Free ticket' };
  }
  if (method === 'card') {
    const number = String(card?.number || '').replace(/\D/g, '');
    if (number.length < 13 || number.length > 19 || !luhn(number)) throw new PaymentError('Enter a valid card number', 400);
    const [mm, yy] = String(card?.expiry || '').split('/').map((p) => Number(p));
    if (!mm || mm > 12 || yy === undefined || Number.isNaN(yy)) throw new PaymentError('Enter the expiry as MM/YY', 400);
    const expiryEnd = new Date(2000 + yy, mm, 1); // first day after the expiry month
    if (expiryEnd <= new Date()) throw new PaymentError('This card has expired', 400);
    if (!/^\d{3,4}$/.test(String(card?.cvv || ''))) throw new PaymentError('Enter a valid CVV', 400);
    if (!String(card?.name || '').trim()) throw new PaymentError('Enter the name on the card', 400);
    if (DECLINED_CARDS.has(number)) throw new PaymentError('Your card was declined by the issuing bank');
    return { method, amount, display: `${cardBrand(number)} •••• ${number.slice(-4)}` };
  }
  if (method === 'upi') {
    const id = String(upiId || '').trim().toLowerCase();
    if (!/^[\w.-]{2,}@[a-z]{2,}$/.test(id)) throw new PaymentError('Enter a valid UPI ID (e.g. name@okaxis)', 400);
    if (DECLINED_UPI.has(id)) throw new PaymentError('The UPI request was declined');
    return { method, amount, display: id };
  }
  if (method === 'netbanking') {
    if (!BANKS.includes(bank)) throw new PaymentError('Choose your bank', 400);
    return { method, amount, display: bank };
  }
  throw new PaymentError('Choose a payment method', 400);
}

function processPayment(details) {
  const result = charge(details);
  return {
    ...result,
    transactionId: `pay_${crypto.randomBytes(7).toString('hex').toUpperCase()}`,
    paidAt: new Date(),
  };
}

module.exports = { processPayment, PaymentError, BANKS };
