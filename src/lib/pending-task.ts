import { useSyncExternalStore } from "react";

const tasks = new Map<string, Promise<unknown>>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Re-entering a page may join a user-started task, never start a duplicate. */
export function runPendingTask<T>(key: string, run: () => Promise<T>): Promise<T> {
  const pending = tasks.get(key);
  if (pending) return pending as Promise<T>;
  const promise = Promise.resolve().then(run).finally(() => {
    if (tasks.get(key) === promise) { tasks.delete(key); notify(); }
  });
  tasks.set(key, promise);
  notify();
  return promise;
}
export function usePendingTask(key: string) {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => tasks.has(key),
    () => false,
  );
}