export type WaveformColors = {
  background: string;
  centerLine: string;
  wave: string;
  selection: string;
  loop: string;
  playhead: string;
};

/**
 * Reads the waveform's colours from the theme tokens (ADR D6), so the
 * canvas follows the theme without hard-coded values. In forced-colors
 * mode the system palette is used instead, because the browser does not
 * recolour canvas pixels on its own.
 */
export function readWaveformColors(element: HTMLElement): WaveformColors {
  if (window.matchMedia('(forced-colors: active)').matches) {
    return {
      background: 'Canvas',
      centerLine: 'GrayText',
      wave: 'CanvasText',
      selection: 'Highlight',
      loop: 'GrayText',
      playhead: 'LinkText',
    };
  }

  const style = getComputedStyle(element);
  const token = (name: string) =>
    style.getPropertyValue(name).trim() || style.color;

  return {
    background: token('--color-surface'),
    centerLine: token('--color-border'),
    wave: token('--color-accent'),
    selection: token('--color-accent'),
    loop: token('--color-muted'),
    playhead: token('--color-fg'),
  };
}
