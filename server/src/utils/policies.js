// Business rules shared by the API and the AI assistant's knowledge.
module.exports = {
  // An unpaid order holds its seats for this long.
  HOLD_MINUTES: 15,
  // Cancelling a paid ticket refunds the amount paid minus this fee.
  CANCELLATION_FEE_PERCENT: 5,
};
