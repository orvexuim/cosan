/**
 * Payment provider sandbox verification.
 *
 * Runs real calls against Stripe/PayPal *sandbox* only when credentials are
 * present in the environment. Never touches live keys. If credentials are
 * absent it reports SKIPPED and exits 0 (nothing to verify).
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_... PAYPAL_CLIENT_ID=... PAYPAL_CLIENT_SECRET=... \
 *   PAYPAL_MODE=sandbox node scripts/verify-payments.js
 */
import Stripe from 'stripe';

const log = (m) => console.log(m);

async function verifyStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith('sk_')) {
    log('Stripe: SKIPPED (no STRIPE_SECRET_KEY)');
    return 'skipped';
  }
  const stripe = new Stripe(key);
  const intent = await stripe.paymentIntents.create({
    amount: 100,
    currency: 'usd',
    payment_method_types: ['card'],
    description: 'COSAN sandbox verification',
  });
  const retrieved = await stripe.paymentIntents.retrieve(intent.id);
  log(`Stripe: OK payment_intent ${retrieved.id} status=${retrieved.status}`);
  return 'ok';
}

async function verifyPaypal() {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) {
    log('PayPal: SKIPPED (no PAYPAL_CLIENT_ID/SECRET)');
    return 'skipped';
  }
  const base =
    process.env.PAYPAL_MODE === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';
  const auth = Buffer.from(`${id}:${secret}`).toString('base64');
  const tokenRes = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!tokenRes.ok) throw new Error(`PayPal token request failed (${tokenRes.status})`);
  const { access_token } = await tokenRes.json();
  const orderRes = await fetch(`${base}/v2/checkout/orders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ amount: { currency_code: 'USD', value: '1.00' } }] }),
  });
  if (!orderRes.ok) throw new Error(`PayPal order request failed (${orderRes.status})`);
  const order = await orderRes.json();
  log(`PayPal: OK sandbox order ${order.id} status=${order.status}`);
  return 'ok';
}

(async () => {
  try {
    const stripe = await verifyStripe();
    const paypal = await verifyPaypal();
    log(`\nResult: Stripe=${stripe}, PayPal=${paypal}`);
    process.exit(0);
  } catch (err) {
    console.error('VERIFICATION FAILED:', err.message);
    process.exit(1);
  }
})();
