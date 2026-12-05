import { Prisma } from '@prisma/client';

// decimal.js rounding mode constant (ROUND_HALF_UP = 4)
const ROUND_HALF_UP = Prisma.Decimal.ROUND_HALF_UP !== undefined ? Prisma.Decimal.ROUND_HALF_UP : 4;

/** Coerce any value to a Prisma.Decimal (exact decimal, never binary float). */
export const D = (v) => new Prisma.Decimal(v == null ? 0 : v);

/** Round a decimal to 2 places using ROUND_HALF_UP (the store rounding policy). */
export const round2 = (v) => D(v).toDecimalPlaces(2, ROUND_HALF_UP);

/** Minimum of two decimals, returned as Decimal. */
export const minDec = (a, b) => (D(a).lt(D(b)) ? D(a) : D(b));

export default { D, round2, minDec };
