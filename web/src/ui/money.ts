const whole = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2 });

/** Kopecks to `1 290 ₴`. */
export function money(kopecks: number): string {
  return `${(kopecks % 100 === 0 ? whole : exact).format(kopecks / 100)}\u00a0₴`;
}
