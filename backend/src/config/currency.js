/**
 * COSMAN — Single authoritative store-currency configuration.
 * MAD is the one store currency for display, calculations, order snapshots
 * and payment preparation. No conversion is performed anywhere.
 */
export const CURRENCY = Object.freeze({
  code: 'MAD',
  symbol: 'DH',
  locale: 'en-MA',
  decimals: 2,
});

export default CURRENCY;
