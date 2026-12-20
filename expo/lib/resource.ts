import { useSyncExternalStore } from "react";

export interface Snapshot<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
}

/** One shared copy of something the server holds: screens read it at once and refresh it when shown. */
export function createResource<T>(fetcher: () => Promise<T>) {
  let snapshot: Snapshot<T> = { data: null, error: null, loading: false };
  const listeners = new Set<() => void>();
  let inflight: Promise<void> | null = null;
  // Bumped by every local change, so a fetch that started before it is not allowed to overwrite it.
  let version = 0;

  function emit(next: Snapshot<T>) {
    snapshot = next;
    for (const notify of listeners) notify();
  }

  function refresh(): Promise<void> {
    if (inflight) return inflight;
    const startedAt = version;
    emit({ ...snapshot, loading: true });
    const run: Promise<void> = fetcher()
      .then(
        (data) => {
          if (startedAt === version) emit({ data, error: null, loading: false });
        },
        (error: unknown) => {
          if (startedAt === version) emit({ ...snapshot, error, loading: false });
        },
      )
      .then(() => {
        inflight = null;
        if (startedAt !== version) return refresh();
      });
    inflight = run;
    return run;
  }

  return {
    refresh,
    get: () => snapshot,
    mutate(change: (data: T) => T) {
      if (snapshot.data === null) return;
      version++;
      emit({ ...snapshot, data: change(snapshot.data) });
    },
    reset() {
      version++;
      emit({ data: null, error: null, loading: false });
    },
    use(): Snapshot<T> {
      return useSyncExternalStore(
        (notify) => {
          listeners.add(notify);
          return () => {
            listeners.delete(notify);
          };
        },
        () => snapshot,
        () => snapshot,
      );
    },
  };
}
