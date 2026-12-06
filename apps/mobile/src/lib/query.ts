import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

type Listener = () => void;
const forbiddenListeners = new Set<Listener>();

/** Подписка на ответы сервера «нет прав» (например, пользователя заблокировали во время работы). */
export function onForbidden(listener: Listener): () => void {
  forbiddenListeners.add(listener);
  return () => forbiddenListeners.delete(listener);
}

function notifyIfForbidden(error: unknown) {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === '42501' || e?.message?.includes('forbidden')) forbiddenListeners.forEach((listener) => listener());
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: notifyIfForbidden }),
  mutationCache: new MutationCache({ onError: notifyIfForbidden }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});
