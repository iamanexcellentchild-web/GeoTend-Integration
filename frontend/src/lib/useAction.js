import { useCallback, useState } from 'react';

/** Run a button or form action with busy and error state. */
export function useAction(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (...args) => {
    setBusy(true);
    setError('');
    try {
      return await action(...args);
    } catch (problem) {
      setError(problem.message || 'Something went wrong. Try again.');
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [action]);

  return { run, busy, error, setError };
}
