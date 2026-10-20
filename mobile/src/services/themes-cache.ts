import { api } from '@/services/api';
import type { TemaOficial } from '@/types/api';

let cache: TemaOficial[] | null = null;

export async function getThemes(signal?: AbortSignal): Promise<TemaOficial[]> {
  if (cache && cache.length) return cache;
  const response = await api.temas(signal ? { signal } : undefined);
  const themes = response.themes || [];
  if (themes.length && !(signal?.aborted)) cache = themes;
  return themes;
}

export function peekThemes(): TemaOficial[] {
  return cache ?? [];
}
