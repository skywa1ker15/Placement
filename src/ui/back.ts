import { useEffect, useRef } from 'react';

const stack: { current: () => void }[] = [];

/** Registers an Android back-button handler while the component is mounted (last mounted wins). */
export function useBack(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const entry = { get current() { return ref.current; } } as { current: () => void };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, []);
}

export function dispatchBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.current();
  return true;
}
