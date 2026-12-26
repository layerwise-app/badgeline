import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '~/lib/utils';

/**
 * A native dialog: it keeps the focus inside, closes with Escape, and gives
 * the focus back.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  className
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={cn('dialog', className)}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className='dialog-in'>
          <header>
            <h2>{title}</h2>
            <button type='button' className='btn btn-plain' onClick={onClose}>
              Close
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
