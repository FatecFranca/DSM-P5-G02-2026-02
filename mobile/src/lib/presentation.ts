import type { HealthResponse, MlHealthResponse, Proposicao, ThemeSourceMode } from '@/types/api';

const MONTHS_SHORT_PT = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

export function formatDate(value?: string | null): string {
  if (!value) return 'Não informado';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  let day: number;
  let monthIndex: number;
  let year: number;
  if (isoMatch) {
    year = Number(isoMatch[1]);
    monthIndex = Number(isoMatch[2]) - 1;
    day = Number(isoMatch[3]);
  } else {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return 'Não informado';
    day = parsed.getUTCDate();
    monthIndex = parsed.getUTCMonth();
    year = parsed.getUTCFullYear();
  }
  if (!isoMatch && Number.isNaN(Date.UTC(year, monthIndex, day))) return 'Não informado';
  const month = MONTHS_SHORT_PT[monthIndex];
  if (!month) return 'Não informado';
  return `${String(day).padStart(2, '0')} ${month} ${year}`;
}

export function formatPercent(value: unknown): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'Não informado';
  }
  const clamped = Math.min(1, Math.max(0, Number(value)));
  return `${Math.round(clamped * 100)}%`;
}

export function toDisplayPercent(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(100, Math.max(0, number));
}

export function formatNumber(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function safeExternalUrl(value?: string | null): string | null {
  if (!value) return null;
  return /^https?:\/\//i.test(value.trim()) ? value.trim() : null;
}

export function normalizeText(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getAvailableThemes<T extends { code: number }>(
  themes: T[],
  picks: { themeCode: string | number }[],
  currentIndex: number,
): T[] {
  const selectedElsewhere = new Set(
    picks
      .filter((_, index) => index !== currentIndex)
      .map((pick) => Number(pick.themeCode))
      .filter(Boolean),
  );
  return themes.filter((theme) => !selectedElsewhere.has(Number(theme.code)));
}

export interface CompatibilityPayloadInput {
  picks: { themeCode: string | number; weight: string | number }[];
  limit: number | string;
  themeSource: ThemeSourceMode;
  startYear?: string;
  endYear?: string;
}

export function buildCompatibilityPayload({
  picks,
  limit,
  themeSource,
  startYear,
  endYear,
}: CompatibilityPayloadInput) {
  const preferences = picks
    .filter((pick) => pick.themeCode)
    .map((pick) => ({
      themeCode: Number(pick.themeCode),
      weight: Number(pick.weight),
    }));
  const payload: {
    source: 'CAMARA';
    themeSource: ThemeSourceMode;
    preferences: { themeCode: number; weight: number }[];
    limit: number;
    period?: { startYear: number; endYear: number };
  } = {
    source: 'CAMARA',
    themeSource,
    preferences,
    limit: Number(limit),
  };
  if (startYear && endYear) {
    payload.period = {
      startYear: Number(startYear),
      endYear: Number(endYear),
    };
  }
  return payload;
}

export interface ProposalReading {
  summary: string | null;
  detail: string | null;
  detailLabel: string;
  status: string | null;
  authors: string[];
  themes: string[];
}

export function buildProposalReading(proposal: Partial<Proposicao> = {}): ProposalReading {
  const summary = proposal.ementa?.trim() || proposal.descricao?.trim() || null;
  const description = proposal.descricao?.trim() || null;
  const detail =
    description?.toLowerCase() === summary?.toLowerCase() ? null : description;

  return {
    summary,
    detail,
    detailLabel:
      proposal.source === 'SENADO'
        ? 'Explicação oficial do Senado'
        : 'Detalhamento oficial da Câmara',
    status: proposal.situacao?.trim() || null,
    authors: (proposal.autores || [])
      .map((author) => author.nome?.trim())
      .filter((name): name is string => Boolean(name)),
    themes: (proposal.temasOficiais || [])
      .map((theme) => theme.tema?.trim())
      .filter((theme): theme is string => Boolean(theme)),
  };
}

export type ServiceStatus = 'checking' | 'online' | 'offline' | 'unknown';

export interface HealthSummary {
  api: ServiceStatus;
  database: ServiceStatus;
  ml: ServiceStatus;
}

export function summarizeHealth(
  apiHealth: HealthResponse | false | null,
  mlHealth: MlHealthResponse | false | null,
): HealthSummary {
  return {
    api:
      apiHealth === null || apiHealth === undefined
        ? 'checking'
        : apiHealth !== false && apiHealth.status === 'ok'
          ? 'online'
          : 'offline',
    database:
      apiHealth === null || apiHealth === undefined
        ? 'checking'
        : apiHealth !== false && apiHealth.database === 'connected'
          ? 'online'
          : 'offline',
    ml:
      mlHealth === null || mlHealth === undefined
        ? 'checking'
        : mlHealth !== false && mlHealth.status === 'ok' && mlHealth.modelLoaded
          ? 'online'
          : 'offline',
  };
}
