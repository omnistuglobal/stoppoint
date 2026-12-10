// The store's clock. Fixed so every run, test and demo is reproducible.
// Override with setNow() in tests; the real system would read the wall clock.
let CURRENT = new Date("2026-12-10T09:00:00+05:30");
export function now() { return new Date(CURRENT.getTime()); }
export function setNow(iso) { CURRENT = new Date(iso); }
export function daysBetween(a, b) {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.floor(ms / 86400000);
}
