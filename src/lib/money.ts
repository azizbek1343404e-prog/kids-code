export const TIYIN = 100;
export const MAX_SOM = 10_000_000;

/** 2500000 tiyin -> "25 000" (thin groups, no currency word). */
export function formatSom(tiyin: number): string {
  const som = Math.trunc(tiyin / TIYIN);
  const rest = Math.abs(tiyin % TIYIN);
  const whole = String(som).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return rest ? `${whole},${String(rest).padStart(2, '0')}` : whole;
}
