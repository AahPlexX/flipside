import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  variant?: 'default' | 'primary';
};

const BASE_CLASSES =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const VARIANT_CLASSES = {
  default:
    'border border-border bg-white/[0.04] text-fg hover:bg-white/10 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-surface',
  primary: 'bg-accent text-surface hover:bg-accent/85',
};

/**
 * The app's button: a native `<button type="button">` with the shared
 * look and a 44 px minimum touch target. Toggle buttons pass `aria-pressed`.
 */
export default function Button({
  variant = 'default',
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type="button"
      className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`}
    />
  );
}
