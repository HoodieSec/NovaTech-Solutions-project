import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Loads data from the API. Pass `poll` (ms) to refresh in the background (used for the live workspace).
export function useApi(path, { poll = 0, skip = false } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    if (!path || skip) return;
    try {
      const d = await api.get(path);
      if (alive.current) { setData(d); setError(null); }
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [path, skip]);

  useEffect(() => {
    alive.current = true;
    setLoading(true);
    reload();
    let t;
    if (poll) t = setInterval(reload, poll);
    return () => { alive.current = false; clearInterval(t); };
  }, [reload, poll]);

  return { data, loading, error, reload, setData };
}

// Wraps an async action with loading state + toast feedback.
export function useAction(toast) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn, success) => {
      setBusy(true);
      try {
        const r = await fn();
        if (success) toast?.success(success);
        return r ?? true;
      } catch (e) {
        toast?.error(e.message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  return [run, busy];
}
