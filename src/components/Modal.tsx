import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { reducedMotion } from '../motion';
import { cn } from '../utils';
import { CloseIcon } from './Icons';

const EXIT_MS = 250; // sama dengan durasi .modal[data-closing] di index.css

/**
 * Jendela modal di atas <dialog> bawaan browser: fokus terkunci di dalam, Esc menutup, halaman di
 * belakang tidak bisa diklik. `children` menerima fungsi `close` yang memutar animasi keluar dulu.
 */
export function Modal({ labelledBy, onClose, className, children }: { labelledBy: string; onClose: () => void; className?: string; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      root.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => onCloseRef.current(), reducedMotion() ? 0 : EXIT_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  const close = () => setClosing(true);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      data-closing={closing || undefined}
      className="modal"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {/* Klik di luar panel menutup */}
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className={cn('modal-panel relative w-full border border-line bg-night/95 shadow-2xl shadow-black/60', className)}>
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan via-blue to-violet" />
          <button
            type="button"
            onClick={close}
            aria-label="Tutup"
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-ink/80 text-dim transition-colors hover:border-cyan/60 hover:text-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
          {children(close)}
        </div>
      </div>
    </dialog>
  );
}
