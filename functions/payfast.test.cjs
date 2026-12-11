const test = require('node:test');
const assert = require('node:assert/strict');
const { createPayfastSignature, isValidPayfastSignature, parsePayfastBody, isAllowedPayfastIpv4 } = require('./payfast/payfast-signature');
const { PLANS } = require('./payfast/payfast');

test('PayFast membership prices are calculated server-side', () => {
  assert.deepEqual(PLANS.basic, { name: 'Basic', monthly: 99, yearly: 948 });
  assert.equal(PLANS.pro.yearly, 1908);
  assert.equal(PLANS.premium.monthly, 349);
});

test('PayFast signatures detect modified payment fields', () => {
  const pairs = [['merchant_id', '10000100'], ['amount', '99.00'], ['item_name', 'Basic membership']];
  const signature = createPayfastSignature(pairs, 'secret phrase');
  assert.equal(isValidPayfastSignature(pairs, signature, 'secret phrase'), true);
  assert.equal(isValidPayfastSignature([['merchant_id', '10000100'], ['amount', '1.00']], signature, 'secret phrase'), false);
});

test('PayFast request parsing and source allow-listing are strict', () => {
  assert.deepEqual(parsePayfastBody(Buffer.from('payment_status=COMPLETE&amount_gross=99.00')), [['payment_status', 'COMPLETE'], ['amount_gross', '99.00']]);
  assert.equal(isAllowedPayfastIpv4('::ffff:197.97.145.145'), true);
  assert.equal(isAllowedPayfastIpv4('127.0.0.1'), false);
});
