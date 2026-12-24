import { useEffect, useRef } from "react";

export type DebouncedCallback<T extends (...args: Parameters<T>) => void> = T & {
  flush: () => ReturnType<T> | void;
  cancel: () => void;
};

export function useDebouncedCallback<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number,
): DebouncedCallback<T> {
  const fnRef = useRef(fn);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const pending = useRef<Parameters<T> | null>(null);
  const delayRef = useRef(delay);
  fnRef.current = fn;
  delayRef.current = delay;

  const apiRef = useRef<DebouncedCallback<T> | null>(null);
  if (!apiRef.current) {
    const cancel = () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      pending.current = null;
    };

    const flush = () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      if (!pending.current) return;
      const args = pending.current;
      pending.current = null;
      return fnRef.current(...(args as Parameters<T>));
    };

    const debounced = ((...args: Parameters<T>) => {
      pending.current = args;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        pending.current = null;
        fnRef.current(...args);
      }, delayRef.current);
    }) as DebouncedCallback<T>;

    debounced.flush = flush;
    debounced.cancel = cancel;
    apiRef.current = debounced;
  }

  useEffect(
    () => () => {
      // Persist the last scheduled call instead of dropping it on unmount.
      void apiRef.current?.flush();
    },
    [],
  );

  return apiRef.current;
}
