import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';

/**
 * Minimal toast queue. Visual feedback only — no vibration claims, since
 * iOS Safari does not expose a reliable haptics API.
 *
 * The animation is pure CSS (`.toast-item` in index.css): a 240 ms pop in, then
 * a fade out that starts at 2.4 s so it finishes exactly when the queue drops
 * the item at 2.6 s. That keeps the 137 KB framer-motion bundle out of the entry
 * chunk for what is, visually, a fade and a 10 px slide.
 */

export interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone?: 'default' | 'success';
}

type Listener = (items: ToastItem[]) => void;
let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l([...items]));
}

/** Keep in sync with the toast-out delay in index.css. */
const LIFETIME = 2600;

export const toast = {
  show(title: string, description?: string, tone: ToastItem['tone'] = 'default') {
    const item: ToastItem = { id: ++seq, title, description, tone };
    items = [...items.slice(-2), item];
    emit();
    window.setTimeout(() => {
      items = items.filter((i) => i.id !== item.id);
      emit();
    }, LIFETIME);
  },
  dismiss(id: number) {
    items = items.filter((i) => i.id !== id);
    emit();
  },
};

export function ToastViewport() {
  const [list, setList] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex flex-col items-center gap-2 px-4
                 pb-[calc(env(safe-area-inset-bottom)+var(--tabbar-h)+1rem)] md:pb-6"
    >
      {list.map((item) => (
        <div
          key={item.id}
          className="toast-item pointer-events-auto flex max-w-[92vw] items-center gap-2.5 rounded-[var(--radius-sm)]
                     border border-line-strong bg-raised px-3.5 py-2.5 shadow-[var(--shadow-toast)]"
        >
          <span
            className={
              item.tone === 'success'
                ? 'size-1.5 shrink-0 rounded-full bg-ok'
                : 'size-1.5 shrink-0 rounded-full bg-accent'
            }
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-medium leading-tight">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-[11.5px] leading-tight text-faint">{item.description}</p>
            )}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  );
}
