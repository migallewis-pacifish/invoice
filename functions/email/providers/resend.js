const { HttpsError } = require('firebase-functions/v2/https');

function createResendProvider({ apiKey, fromEmail }) {
  function configured(emailPattern) {
    const configuredFrom = String(fromEmail()).trim();
    const address = configuredFrom.match(/<([^<>]+)>$/)?.[1] || configuredFrom;
    return !!apiKey() && emailPattern.test(address);
  }

  async function send(message) {
    const idempotencyKey = message.sender.metadata.sendRecordId || message.sender.metadata.reminderQueueId;
    const payload = {
      from: fromEmail(),
      to: message.to,
      cc: message.cc,
      bcc: message.bcc,
      reply_to: message.sender.replyToEmail || undefined,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: message.attachments.map(attachment => ({
        filename: attachment.filename,
        content: attachment.content,
      })),
      tags: [{ name: 'company_id', value: message.sender.companyId }],
    };
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.id) {
      throw new HttpsError('internal', `Resend rejected the email (${response.status}).`);
    }
    return body.id;
  }

  return { configured, send };
}

module.exports = { createResendProvider };
