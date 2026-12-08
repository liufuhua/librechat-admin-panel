import { useRouter, useRouterState } from '@tanstack/react-router';
import { useCallback } from 'react';

// Persist only a declared tab/step, never form fields or credentials.
export function useNavigationState<T extends string | number | boolean>(key: string, fallback: T, allowed?: readonly T[]) {
  const router = useRouter();
  const search = useRouterState({ select: state => state.location.search }) as Record<string, unknown>;
  const raw = search[key] === undefined ? fallback : typeof fallback === 'number' ? Number(search[key]) : typeof fallback === 'boolean' ? search[key] === true || search[key] === 'true' : search[key];
  const valid = typeof raw === typeof fallback && String(raw).length <= 2048 && (typeof raw !== 'number' || Number.isSafeInteger(raw) && raw >= 0);
  const value = valid && (!allowed || allowed.includes(raw as T)) ? raw as T : fallback;
  const setValue = useCallback((next: T) => {
    if (allowed && !allowed.includes(next)) return;
    void router.navigate({ search: (previous: Record<string, unknown>) => ({ ...previous, [key]: next === fallback ? undefined : next }) } as Parameters<typeof router.navigate>[0]);
  }, [router, key, fallback]);
  return [value, setValue] as const;
}
