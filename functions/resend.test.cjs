const test = require('node:test');
const assert = require('node:assert/strict');
const { createResendProvider } = require('./email/providers/resend');

test('Resend provider sends rendered HTML, text, and attachments', async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({ id: 'email-123' }) };
  };
  try {
    const provider = createResendProvider({ apiKey: () => 're_test', fromEmail: () => 'Invoice <billing@example.com>' });
    const id = await provider.send({
      to: ['client@example.com'], cc: [], bcc: [], subject: 'Invoice 1',
      text: 'Rendered text', html: '<p>Rendered template</p>',
      attachments: [{ filename: 'invoice.pdf', content: 'cGRm' }],
      sender: { companyId: 'company-1', replyToEmail: 'accounts@example.com', metadata: { sendRecordId: 'record-1' } },
    });
    assert.equal(id, 'email-123');
    assert.equal(request.url, 'https://api.resend.com/emails');
    assert.equal(request.options.headers['Idempotency-Key'], 'record-1');
    const payload = JSON.parse(request.options.body);
    assert.equal(payload.html, '<p>Rendered template</p>');
    assert.deepEqual(payload.attachments, [{ filename: 'invoice.pdf', content: 'cGRm' }]);
  } finally {
    global.fetch = originalFetch;
  }
});

test('Resend configuration requires both a secret and valid From address', () => {
  assert.equal(createResendProvider({ apiKey: () => 'key', fromEmail: () => 'Invoice <billing@example.com>' }).configured(/^[^\s@]+@[^\s@]+\.[^\s@]+$/), true);
  assert.equal(createResendProvider({ apiKey: () => '', fromEmail: () => 'billing@example.com' }).configured(/^[^\s@]+@[^\s@]+\.[^\s@]+$/), false);
});
