import { useCallback, useEffect, useRef, useState } from 'react';
import * as store from './offlineStore';

/**
 * Load data for a page. With `cacheKey`, the last good copy is shown while
 * offline. With `interval`, it reloads in the background while visible.
 */
export function useLoad(loader, deps, { cacheKey, interval } = {}) {
  const [state, setState] = useState({ data: null, error: '', loading: true, stale: false });
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps);

  const reload = useCallback(async () => {
    latest.current += 1;
    const run = latest.current;
    try {
      const data = await load();
      if (cacheKey) store.set(cacheKey, data);
      if (run === latest.current) setState({ data, error: '', loading: false, stale: false });
    } catch (error) {
      if (run !== latest.current) return;
      const cached = error.isNetwork && cacheKey ? store.get(cacheKey) : null;
      setState((previous) => ({
        data: previous.data ?? cached,
        error: cached || (previous.data && error.isNetwork) ? '' : error.message,
        loading: false,
        stale: Boolean(error.isNetwork && (previous.data ?? cached)),
      }));
    }
  }, [load, cacheKey]);

  useEffect(() => {
    setState({ data: null, error: '', loading: true, stale: false });
    reload();
    const onOnline = () => reload();
    window.addEventListener('online', onOnline);
    const timer = interval && setInterval(() => { if (!document.hidden) reload(); }, interval);
    return () => {
      latest.current += 1;
      window.removeEventListener('online', onOnline);
      clearInterval(timer);
    };
  }, [reload, interval]);

  return { ...state, reload };
}
