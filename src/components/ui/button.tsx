import type { ComponentProps } from 'react';
import { cn } from '~/lib/utils';

export type ButtonLook = 'solid' | 'line' | 'loud' | 'plain';

/** Classes of a button, also for links that look like one. */
export const button = (look: ButtonLook = 'solid', className?: string) =>
  cn('btn', `btn-${look}`, className);

export function Button({
  look,
  className,
  type = 'button',
  busy,
  children,
  ...props
}: ComponentProps<'button'> & { look?: ButtonLook; busy?: boolean }) {
  return (
    <button
      type={type}
      className={button(look, className)}
      aria-busy={busy || undefined}
      {...props}
      disabled={props.disabled || busy}
    >
      {children}
    </button>
  );
}
