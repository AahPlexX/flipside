const INTERACTIVE_SELECTOR =
  'input, textarea, select, button, a[href], summary, [contenteditable="true"]';

/**
 * True when a key event started inside a control that has its own use for
 * the key (typing, activating a button), so global shortcuts must not fire.
 */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(INTERACTIVE_SELECTOR) !== null;
}
