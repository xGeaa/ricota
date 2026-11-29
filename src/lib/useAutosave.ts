import { useEffect, useRef } from 'react';

/**
 * Debounced save for free-text fields: saves `delay` ms after the last edit
 * and flushes pending changes on unmount.
 */
export function useAutosave(
  value: string,
  persisted: string,
  save: (value: string) => void,
  delay = 900,
): void {
  const saveRef = useRef(save);
  const latest = useRef(value);
  const persistedRef = useRef(persisted);

  useEffect(() => {
    saveRef.current = save;
    latest.current = value;
    persistedRef.current = persisted;
  });

  useEffect(() => {
    if (value === persisted) return;
    const timer = setTimeout(() => saveRef.current(value), delay);
    return () => clearTimeout(timer);
  }, [value, persisted, delay]);

  useEffect(
    () => () => {
      if (latest.current !== persistedRef.current) saveRef.current(latest.current);
    },
    [],
  );
}
