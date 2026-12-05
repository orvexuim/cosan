/**
 * Payment enablement — server-side source of truth (read dynamically).
 * COD is the only enabled method for launch. Online providers stay
 * implemented but DISABLED until explicitly approved and configured.
 */
const flag = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

export const isPaymentEnabled = (m) => {
  if (m === 'CASH_ON_DELIVERY') return flag(process.env.PAYMENT_COD_ENABLED, true);
  return flag(process.env['PAYMENT_' + m + '_ENABLED'], false);
};

export const PAYMENTS = {
  get CASH_ON_DELIVERY() { return isPaymentEnabled('CASH_ON_DELIVERY'); },
  get YOUCANPAY() { return isPaymentEnabled('YOUCANPAY'); },
  get STRIPE() { return isPaymentEnabled('STRIPE'); },
  get PAYPAL() { return isPaymentEnabled('PAYPAL'); },
};
export default PAYMENTS;
