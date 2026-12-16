import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * In-memory state for a page's view (filters, page number, expanded rows).
 *
 * Routes are unmounted when the bottom tab changes, so component state alone
 * resets. Keeping the values here makes an intentional tab switch return to
 * the same view for the lifetime of the document. Nothing is written to
 * localStorage — a reload starts clean.
 */
const memory = new Map<string, unknown>();

export function clearPageStates(): void {
  memory.clear();
}

export function usePageState<T>(
  key: string,
  create: () => T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const saved = memory.get(key) as T | undefined;
    return saved === undefined ? create() : saved;
  });

  useEffect(() => {
    memory.set(key, value);
  }, [key, value]);

  return [value, setValue];
}
