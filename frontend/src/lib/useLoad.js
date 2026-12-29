import { QueryClient, useQuery } from '@tanstack/react-query';
import * as store from './offlineStore';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000, // moving between pages does not refetch straight away
      retry: (failures, error) => failures < 2 && error.status >= 500,
      networkMode: 'always', // let requests fail offline so saved copies show
    },
  },
});

/** Reload everything whose key starts with these parts, e.g. refresh('courses'). */
export const refresh = (...key) => queryClient.invalidateQueries({ queryKey: key });

/**
 * Load data for a page. With `saved`, the last copy on this device shows at
 * once, then updates; it is also what people see offline.
 */
export function useLoad(key, loader, { saved = false, interval = false } = {}) {
  const name = key.join(':');
  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      const owner = store.getUser()?.id;
      const data = await loader();
      // Someone else may have signed in while this was loading.
      if (saved && store.getUser()?.id === owner) store.set(name, data);
      return data;
    },
    initialData: () => (saved ? store.get(name) ?? undefined : undefined),
    initialDataUpdatedAt: 0,
    refetchInterval: interval,
  });
  return {
    data: query.data,
    loading: query.isPending,
    error: query.data === undefined || !query.error?.isNetwork ? query.error?.message ?? '' : '',
    stale: Boolean(query.error?.isNetwork && query.data !== undefined),
  };
}
