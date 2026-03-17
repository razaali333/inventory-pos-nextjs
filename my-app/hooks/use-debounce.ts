// hooks/use-debounce.ts
import { useState, useEffect } from "react";

/**
 * useDebounce
 * Delays updating the value until after a specified delay time (default 300ms).
 * Example: const debouncedSearch = useDebounce(searchTerm, 300);
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}
