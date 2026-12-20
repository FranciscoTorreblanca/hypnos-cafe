import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export interface Load<T> {
  data: T | null;
  failed: boolean;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Something the server holds that one screen shows: read when the screen comes into view and whenever `key` changes.
 * An answer for an earlier key never lands on the screen of a later one.
 */
export function useLoad<T>(key: string, fetcher: () => Promise<T>): Load<T> {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean; loading: boolean }>({ key, data: null, failed: false, loading: true });
  const latest = useRef(key);
  const run = useRef(fetcher);
  latest.current = key;
  run.current = fetcher;

  const reload = useCallback(async () => {
    const asked = latest.current;
    setState((s) => (s.key === asked ? { ...s, loading: true } : { key: asked, data: null, failed: false, loading: true }));
    try {
      const data = await run.current();
      if (latest.current === asked) setState({ key: asked, data, failed: false, loading: false });
    } catch {
      if (latest.current === asked) setState((s) => ({ key: asked, data: s.key === asked ? s.data : null, failed: true, loading: false }));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
      // `key` restarts the read when the period or the range changes.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reload, key]),
  );

  const current = state.key === key;
  return { data: current ? state.data : null, failed: current && state.failed, loading: !current || state.loading, reload };
}
