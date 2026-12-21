/** `1 290 ₴`, with kopecks only when there are any. */
export function formatMoney(kopecks: number): string {
  const [whole, fraction] = (kopecks / 100).toFixed(2).split('.') as [string, string];
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${grouped}${fraction === '00' ? '' : `,${fraction}`}\u00a0₴`;
}
