const { createGmailProvider } = require('./providers/gmail');
const { createMicrosoftProvider } = require('./providers/microsoft');
const { createResendProvider } = require('./providers/resend');
const { dispatchEmail, resolveRoute } = require('./dispatcher');
const { createSendCoordinator, recordIdFor, sanitizedError } = require('./send-coordinator');
const { verifySendGridSignature, normalizeSendGridEvent, eventUpdate, suppressionBlockReason } = require('./email-status');

/**
 * Public composition surface for the email subsystem. Firebase's main entry
 * point imports email functionality from here instead of knowing where each
 * provider, dispatcher, coordinator, or status helper lives.
 */
module.exports = {
  createGmailProvider,
  createMicrosoftProvider,
  createResendProvider,
  dispatchEmail,
  resolveRoute,
  createSendCoordinator,
  recordIdFor,
  sanitizedError,
  verifySendGridSignature,
  normalizeSendGridEvent,
  eventUpdate,
  suppressionBlockReason,
};
