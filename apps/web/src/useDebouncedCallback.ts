import { useEffect, useRef } from "react";

export function useDebouncedCallback<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number,
): T {
  const fnRef = useRef(fn);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  fnRef.current = fn;

  useEffect(() => () => clearTimeout(timer.current), []);

  return ((...args: Parameters<T>) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fnRef.current(...args), delay);
  }) as T;
}