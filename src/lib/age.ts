import { env } from '@/config/env';
import { localYear } from '@/lib/time';

/**
 * Only the birth year is known. The lowest possible age is used, so nobody who may still be
 * under the consent age slips through because of a birthday later this year.
 */
export const lowestAge = (birthYear: number, year: number = localYear()): number => year - birthYear - 1;

/** True when the person cannot have reached the minimum age yet. */
export const isTooYoung = (birthYear: number, year: number = localYear()): boolean => year - birthYear < env().MIN_AGE;

export const needsConsent = (birthYear: number, year: number = localYear()): boolean =>
  lowestAge(birthYear, year) < env().CONSENT_AGE;
