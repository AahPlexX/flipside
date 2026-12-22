/**
 * Formats seconds as `m:ss.t` (minutes, seconds, tenths), e.g. `1:15.3`.
 * The value is truncated, not rounded, so a readout never shows a time
 * the playhead has not reached yet.
 */
export function formatTime(sec: number): string {
  const safeSec = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const totalTenths = Math.floor(safeSec * 10);
  const minutes = Math.floor(totalTenths / 600);
  const seconds = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
