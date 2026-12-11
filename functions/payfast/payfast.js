const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const { randomUUID, timingSafeEqual } = require('crypto');
const { createPayfastSignature, isAllowedPayfastIpv4, isValidPayfastSignature, parsePayfastBody } = require('./payfast-signature');

const merchantId = defineSecret('PAYFAST_MERCHANT_ID');
const merchantKey = defineSecret('PAYFAST_MERCHANT_KEY');
const passphrase = defineSecret('PAYFAST_PASSPHRASE');
const environment = defineString('PAYFAST_ENVIRONMENT', { default: 'sandbox' });
const publicSiteUrl = defineString('PUBLIC_SITE_URL');
const notifyUrl = defineString('PAYFAST_NOTIFY_URL');

const PLANS = Object.freeze({
  basic: { name: 'Basic', monthly: 99, yearly: 948 },
  pro: { name: 'Pro', monthly: 199, yearly: 1908 },
  premium: { name: 'Premium', monthly: 349, yearly: 3468 },
});

function host() { return environment.value().toLowerCase() === 'production' ? 'www.payfast.co.za' : 'sandbox.payfast.co.za'; }
function safeEqual(a, b) { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); }
function splitName(name) { const [first = '', ...rest] = String(name).trim().split(/\s+/); return { first: first.slice(0, 100), last: rest.join(' ').slice(0, 100) }; }
function validId(value) { return /^[A-Za-z0-9_-]{1,128}$/.test(String(value || '')); }

async function assertMember(db, uid, companyId) {
  const [user, company] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`companies/${companyId}`).get()]);
  if (!company.exists || (user.get('companyId') !== companyId && !(company.get('users') || []).includes(uid))) {
    throw new HttpsError('permission-denied', 'You are not a member of this company.');
  }
  return { user: user.data() || {}, company: company.data() || {} };
}

function makeExports(admin) {
  const db = admin.firestore();
  const secrets = [merchantId, merchantKey, passphrase];

  const createMembershipPayment = onCall({ secrets }, async request => {
    if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Sign in is required.');
    const { companyId, planId, billingCycle } = request.data || {};
    if (!validId(companyId) || !PLANS[planId] || !['monthly', 'yearly'].includes(billingCycle)) {
      throw new HttpsError('invalid-argument', 'Choose a valid membership plan and billing cycle.');
    }
    const identity = await assertMember(db, request.auth.uid, companyId);
    const email = String(request.auth.token.email || identity.user.email || identity.company.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('failed-precondition', 'A valid account email is required.');
    const amount = PLANS[planId][billingCycle];
    const reference = `MEM-${randomUUID()}`;
    const paymentRef = db.doc(`companies/${companyId}/membershipPayments/${reference}`);
    const site = new URL(publicSiteUrl.value());
    if (site.protocol !== 'https:') throw new HttpsError('failed-precondition', 'PUBLIC_SITE_URL must use HTTPS.');
    const callback = new URL(notifyUrl.value());
    if (callback.protocol !== 'https:') throw new HttpsError('failed-precondition', 'PAYFAST_NOTIFY_URL must use HTTPS.');
    const name = splitName(identity.user.displayName || request.auth.token.name || identity.company.name || 'Member');
    const fields = {
      merchant_id: merchantId.value(), merchant_key: merchantKey.value(),
      return_url: new URL('/membership?payment=returned', site).toString(),
      cancel_url: new URL('/membership?payment=cancelled', site).toString(), notify_url: callback.toString(),
      name_first: name.first, name_last: name.last, email_address: email,
      m_payment_id: reference, amount: amount.toFixed(2), item_name: `${PLANS[planId].name} membership`,
      item_description: `${billingCycle} membership for ${identity.company.name || companyId}`.slice(0, 255),
      custom_str1: companyId, custom_str2: planId, custom_str3: billingCycle,
    };
    const order = ['merchant_id','merchant_key','return_url','cancel_url','notify_url','name_first','name_last','email_address','m_payment_id','amount','item_name','item_description','custom_str1','custom_str2','custom_str3'];
    fields.signature = createPayfastSignature(order.map(key => [key, fields[key] || '']), passphrase.value());
    await paymentRef.create({ reference, companyId, userId: request.auth.uid, planId, billingCycle, amount, currency: 'ZAR', status: 'pending', createdAt: admin.firestore.FieldValue.serverTimestamp() });
    return { action: `https://${host()}/eng/process`, fields, reference };
  });

  const payfastItn = onRequest({ secrets: [merchantId, passphrase] }, async (request, response) => {
    if (request.method !== 'POST') return response.status(405).send('Method not allowed');
    if (!isAllowedPayfastIpv4(request.ip || '')) return response.status(403).send('Untrusted source');
    const pairs = parsePayfastBody(request.rawBody); const values = new Map(pairs);
    const signaturePairs = pairs.filter(([key]) => key !== 'signature');
    if (!isValidPayfastSignature(signaturePairs, values.get('signature') || '', passphrase.value()) || !safeEqual(values.get('merchant_id') || '', merchantId.value())) return response.status(400).send('Invalid payment');
    const reference = values.get('m_payment_id') || ''; const companyId = values.get('custom_str1') || '';
    if (!/^MEM-[0-9a-f-]{36}$/i.test(reference) || !validId(companyId)) return response.status(400).send('Invalid reference');
    const body = signaturePairs.map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%20/g, '+')}`).join('&');
    const validation = await fetch(`https://${host()}/eng/query/validate`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (!validation.ok || (await validation.text()).trim() !== 'VALID') return response.status(400).send('Validation failed');
    try {
      const paymentRef = db.doc(`companies/${companyId}/membershipPayments/${reference}`);
      await db.runTransaction(async transaction => {
        const snapshot = await transaction.get(paymentRef); if (!snapshot.exists) throw new Error('Missing payment');
        const payment = snapshot.data(); const gross = Number(values.get('amount_gross'));
        if (!Number.isFinite(gross) || Math.abs(payment.amount - gross) > 0.001) throw new Error('Amount mismatch');
        const complete = values.get('payment_status') === 'COMPLETE'; const now = admin.firestore.FieldValue.serverTimestamp();
        transaction.set(paymentRef, { status: String(values.get('payment_status') || '').toLowerCase(), payfastPaymentId: values.get('pf_payment_id') || null, updatedAt: now }, { merge: true });
        if (complete) transaction.set(db.doc(`companies/${companyId}`), { membership: { planId: payment.planId, billingCycle: payment.billingCycle, status: 'active', paymentReference: reference, activatedAt: now }, updatedAt: now }, { merge: true });
      });
      return response.status(200).send('OK');
    } catch (error) { console.error('PayFast membership ITN failed', error); return response.status(400).send('Payment mismatch'); }
  });

  return { createMembershipPayment, payfastItn };
}

module.exports = { makeExports, PLANS };
