import { useEffect, useRef, useState, useCallback } from "react";

/**
 * Delays updating a value until `delayMs` have elapsed since the last change.
 * Ideal for search inputs, filters, and typeahead lookups.
 */
export function useDebounce<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Returns a throttled callback that runs at most once every `intervalMs`.
 * Ideal for preventing rapid double-submits, button spam, or frequent scroll/resize work.
 */
export function useThrottle<T extends (...args: any[]) => any>(
  fn: T,
  intervalMs = 1000
): (...args: Parameters<T>) => void {
  const lastRunRef = useRef<number>(0);

  return useCallback(
    (...args: Parameters<T>) => {
      const now = Date.now();
      if (now - lastRunRef.current >= intervalMs) {
        lastRunRef.current = now;
        fn(...args);
      }
    },
    [fn, intervalMs]
  );
}
