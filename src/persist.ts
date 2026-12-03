// A trainer session kept in localStorage so a reload picks it up where the student left it: a phone
// drops the page when the student switches apps for a while.
import type { StoreApi, UseBoundStore } from "zustand";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const resumers = new Map<UseBoundStore<StoreApi<any>>, (saved: any) => void>();

/**
 * How a session store picks up a state it didn't make itself: its saved one after a reload, or one
 * joined from another device (live.ts). Either way a step that was in flight there (loading the
 * next drill, the engine's reply) has nobody running it here until `resume` starts it again.
 */
export function onResume<T>(store: UseBoundStore<StoreApi<T | null>>, valid: (saved: T) => boolean, resume: (saved: T) => void) {
  resumers.set(store, (s: T) => valid(s) && resume(s));
}

/** Carries on with whatever the store's current state was in the middle of (see onResume). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function takeOver(store: UseBoundStore<StoreApi<any>>) {
  const s = store.getState();
  if (s) resumers.get(store)?.(s);
}

/**
 * Restores the store's last saved value (when `valid` accepts it) through `resume`, and keeps saving
 * it from then on. Call once at startup.
 */
export function keepSession<T>(
  store: UseBoundStore<StoreApi<T | null>>,
  key: string,
  valid: (saved: T) => boolean,
  resume: (saved: T) => void,
) {
  onResume(store, valid, resume);
  let saved: T | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    saved = null;
  }
  store.subscribe((s) => {
    try {
      if (s) localStorage.setItem(key, JSON.stringify(s));
      else localStorage.removeItem(key);
    } catch {
      // Private mode or full storage: the session just won't survive a reload.
    }
  });
  if (saved && valid(saved)) resume(saved);
}
