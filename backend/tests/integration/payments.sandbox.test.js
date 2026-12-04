import { describe, it, expect } from '@jest/globals';

// These tests hit real provider SANDBOX APIs and are therefore skipped unless
// both sandbox credentials and an explicit opt-in flag are present. This keeps
// CI deterministic and avoids accidental live calls.
const stripeEnabled =
  process.env.RUN_PAYMENT_SANDBOX === '1' &&
  typeof process.env.STRIPE_SECRET_KEY === 'string' &&
  process.env.STRIPE_SECRET_KEY.startsWith('sk_');

const describeStripe = stripeEnabled ? describe : describe.skip;

describeStripe('Stripe sandbox verification (requires STRIPE_SECRET_KEY + RUN_PAYMENT_SANDBOX=1)', () => {
  it('creates and retrieves a test PaymentIntent', async () => {
    const { default: Stripe } = await import('stripe');
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const intent = await stripe.paymentIntents.create({
      amount: 100,
      currency: 'usd',
      payment_method_types: ['card'],
    });
    const retrieved = await stripe.paymentIntents.retrieve(intent.id);
    expect(retrieved.id).toBe(intent.id);
  });
});
