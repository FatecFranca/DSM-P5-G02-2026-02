import type {
  CompatibilityRequest,
  CompatibilityResponse,
  EstatisticasResponse,
  HealthResponse,
  MlHealthResponse,
  Orgao,
  Paginated,
  ParlamentarDetail,
  ParlamentarListItem,
  PerfilTematico,
  PredictResponse,
  Proposicao,
  ProposicoesQuery,
  TemasResponse,
  ThemeSourceMode,
  Votacao,
  Casa,
} from '@/types/api';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  'http://158.158.48.119'
).replace(/\/+$/, '');

const REQUEST_TIMEOUT = 20_000;

const MESSAGES = {
  invalidResponse: 'A fonte de dados enviou uma resposta inválida. Tente novamente.',
  network: 'Não foi possível conectar à fonte de dados. Tente novamente.',
  server: 'Não foi possível carregar os dados agora. Tente novamente.',
  timeout: 'A fonte de dados demorou mais de 20 segundos para responder.',
  cancelled: 'A solicitação foi cancelada.',
} as const;

export class ApiError extends Error {
  code: string;
  status: number | null;

  constructor(
    message: string,
    options: { code?: string; status?: number | null; cause?: unknown } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code ?? 'API_ERROR';
    this.status = options.status ?? null;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

export function isRequestCancelled(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'REQUEST_CANCELLED';
}

interface RequestOptions {
  signal?: AbortSignal;
}

async function request(path: string, options: RequestOptions & RequestInit = {}) {
  const controller = new AbortController();
  const callerSignal = options.signal;
  let timedOut = false;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { Accept: 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
    });
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text) as unknown;
    } catch (cause) {
      throw new ApiError(MESSAGES.invalidResponse, {
        code: 'INVALID_RESPONSE',
        status: response.status,
        cause,
      });
    }
    if (!response.ok) {
      const payload = data as { error?: { code?: string; message?: string }; message?: string };
      const serverMessage = payload?.error?.message || payload?.message;
      throw new ApiError(
        response.status >= 500
          ? MESSAGES.server
          : serverMessage || MESSAGES.server,
        {
          code: payload?.error?.code || `HTTP_${response.status}`,
          status: response.status,
        },
      );
    }
    if (!data || typeof data !== 'object') {
      throw new ApiError(MESSAGES.invalidResponse, {
        code: 'INVALID_RESPONSE',
        status: response.status,
      });
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (timedOut) {
      throw new ApiError(MESSAGES.timeout, { code: 'TIMEOUT', cause: error });
    }
    if (callerSignal?.aborted || (error as { name?: string })?.name === 'AbortError') {
      throw new ApiError(MESSAGES.cancelled, {
        code: 'REQUEST_CANCELLED',
        cause: error,
      });
    }
    throw new ApiError(MESSAGES.network, { code: 'NETWORK_ERROR', cause: error });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
}

const get = (path: string, options?: RequestOptions) => request(path, options);

const post = (
  path: string,
  body: unknown,
  options: RequestOptions & { headers?: Record<string, string> } = {},
) =>
  request(path, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  });

function queryString(values: Record<string, string | number | undefined | null>) {
  const parts: string[] = [];
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  });
  return parts.join('&');
}

export const api = {
  health: (options?: RequestOptions) => get('/health', options) as Promise<HealthResponse>,
  mlHealth: (options?: RequestOptions) => get('/api/ml/health', options) as Promise<MlHealthResponse>,
  predict: (text: string, options?: RequestOptions) =>
    post('/api/ml/predict', { text }, options) as Promise<PredictResponse>,
  temas: (options?: RequestOptions) => get('/api/temas?source=CAMARA', options) as Promise<TemasResponse>,
  deputados: (page = 1, limit = 12, options?: RequestOptions) =>
    get(`/api/parlamentares/deputados?${queryString({ page, limit })}`, options) as Promise<
      Paginated<ParlamentarListItem>
    >,
  senadores: (page = 1, limit = 12, options?: RequestOptions) =>
    get(`/api/parlamentares/senadores?${queryString({ page, limit })}`, options) as Promise<
      Paginated<ParlamentarListItem>
    >,
  deputado: (id: number, options?: RequestOptions) =>
    get(`/api/parlamentares/deputados/${id}`, options) as Promise<{ data: ParlamentarDetail }>,
  senador: (id: number, options?: RequestOptions) =>
    get(`/api/parlamentares/senadores/${id}`, options) as Promise<{ data: ParlamentarDetail }>,
  proposicoes: ({ page = 1, limit = 10, ano, tipo, source }: ProposicoesQuery = {}, options?: RequestOptions) =>
    get(`/api/proposicoes?${queryString({ page, limit, ano, tipo, source })}`, options) as Promise<
      Paginated<Proposicao>
    >,
  proposicao: (id: number, source: 'CAMARA' | 'SENADO' = 'CAMARA', options?: RequestOptions) =>
    get(`/api/proposicoes/${id}?${queryString({ source })}`, options) as Promise<{ data: Proposicao }>,
  proposicoesDeputado: (id: number, page = 1, limit = 5, options?: RequestOptions) =>
    get(`/api/parlamentares/deputados/${id}/proposicoes?${queryString({ page, limit })}`, options) as Promise<
      Paginated<Proposicao>
    >,
  proposicoesSenador: (id: number, page = 1, limit = 5, options?: RequestOptions) =>
    get(`/api/parlamentares/senadores/${id}/proposicoes?${queryString({ page, limit })}`, options) as Promise<
      Paginated<Proposicao>
    >,
  perfilTematico: (
    id: number,
    {
      themeSource = 'enriched',
      startYear,
      endYear,
    }: { themeSource?: ThemeSourceMode; startYear?: number; endYear?: number } = {},
    options?: RequestOptions,
  ) =>
    get(
      `/api/parlamentares/deputados/${id}/perfil-tematico?${queryString({ themeSource, startYear, endYear })}`,
      options,
    ) as Promise<PerfilTematico>,
  estatisticas: (
    casa: Casa,
    id: number,
    dataInicio: string,
    dataFim: string,
    options?: RequestOptions,
  ) =>
    get(
      `/api/parlamentares/${casa}/${id}/estatisticas?${queryString({ dataInicio, dataFim })}`,
      options,
    ) as Promise<EstatisticasResponse>,
  votacoes: (
    casa: Casa,
    id: number,
    dataInicio: string,
    dataFim: string,
    page = 1,
    limit = 6,
    options?: RequestOptions,
  ) =>
    get(
      `/api/parlamentares/${casa}/${id}/votacoes?${queryString({ dataInicio, dataFim, page, limit })}`,
      options,
    ) as Promise<Paginated<Votacao>>,
  orgaos: (
    casa: Casa,
    id: number,
    dataInicio: string,
    dataFim: string,
    page = 1,
    limit = 6,
    options?: RequestOptions,
  ) =>
    get(
      `/api/parlamentares/${casa}/${id}/orgaos?${queryString({ dataInicio, dataFim, page, limit })}`,
      options,
    ) as Promise<Paginated<Orgao>>,
  compatibilidade: (payload: CompatibilityRequest, options?: RequestOptions) =>
    post('/api/compatibilidade', payload, options) as Promise<CompatibilityResponse>,
};

export function extractList<T>(payload: unknown): Paginated<T> {
  if (Array.isArray(payload)) return { data: payload as T[], pagination: { page: 1, limit: payload.length, total: payload.length, totalPages: 1 } };
  const record = payload as { data?: T[]; pagination?: Paginated<T>['pagination'] } | null;
  if (record && Array.isArray(record.data)) {
    return { data: record.data, pagination: record.pagination || { page: 1, limit: record.data.length, total: record.data.length, totalPages: 1 } };
  }
  throw new ApiError(MESSAGES.invalidResponse, { code: 'INVALID_RESPONSE' });
}
