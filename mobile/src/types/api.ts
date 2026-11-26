export type ProposicaoSource = 'CAMARA' | 'SENADO';
export type Casa = 'deputados' | 'senadores';
export type ThemeSourceMode = 'official' | 'enriched';

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
}

export interface MlHealthResponse {
  status: 'ok';
  modelLoaded: boolean;
  modelName: string;
  modelVersion: string;
  classes: number;
}

export interface PredictLabel {
  code: string;
  name: string;
  decisionScore: number;
}

export interface PredictResponse {
  labels: PredictLabel[];
  labelCount: number;
  model: {
    name: string;
    version: string;
    source: 'CAMARA';
    years: number[];
  };
}

export interface TemaOficial {
  code: number;
  name: string;
  description?: string | null;
  examples?: string[];
}

export interface TemasResponse {
  source?: string;
  count: number;
  themes: TemaOficial[];
}

export interface ProposicaoAutor {
  externalId: number | null;
  nome: string;
  tipo?: string | null;
  uri?: string | null;
  parlamentarExternalId?: number | null;
}

export interface TemaOficialProposicao {
  codTema: number;
  tema: string;
}

export interface Proposicao {
  externalId: number;
  source: ProposicaoSource;
  tipo: string;
  numero: number;
  ano: number;
  ementa: string | null;
  descricao: string | null;
  dataApresentacao: string | null;
  situacao: string | null;
  uri?: string;
  urlFonte: string | null;
  autores: ProposicaoAutor[];
  temasOficiais: TemaOficialProposicao[];
  fetchedAt?: string;
}

export interface ProposicoesQuery {
  page?: number;
  limit?: number;
  ano?: number | string;
  tipo?: string;
  source?: ProposicaoSource;
}

export interface ParlamentarListItem {
  externalId: number;
  nome: string;
  partido?: string | null;
  uf?: string | null;
  fotoUrl?: string | null;
  email?: string | null;
}

export interface ParlamentarDetail extends ParlamentarListItem {
  casa?: string;
  source?: ProposicaoSource;
  uri?: string | null;
  nomeCivil?: string | null;
  urlFoto?: string | null;
  situacao?: string | null;
}

export interface EstatisticasResponse {
  parlamentar: { externalId: number; source: ProposicaoSource };
  periodo: { inicio: string; fim: string };
  estatisticas: {
    proposicoes: number;
    votacoes: number;
    comissoesOrgaos: number;
    temasDistintos: number;
  };
  temas: { codTema: number; tema: string; quantidade: number }[];
}

export interface Votacao {
  votacaoExternalId: string;
  data: string;
  voto: string;
  descricao: string | null;
  resultado: string | null;
  casa: string;
  proposicaoExternalId: number | null;
}

export interface Orgao {
  orgaoExternalId: number;
  sigla: string;
  nome: string;
  casa: string;
  funcao: string | null;
  inicio: string | null;
  fim: string | null;
}

export interface PerfilTematico {
  parliamentarian: { id: number; name: string; party: string | null; uf: string | null };
  source: 'CAMARA';
  period: { startYear: number; endYear: number };
  themeSource: ThemeSourceMode;
  documentsAnalyzed: number;
  documentsWithThemes: number;
  documentsWithOfficialThemes: number;
  documentsWithMLThemes: number;
  documentsWithoutThemes: number;
  coverage: number;
  officialCoverage: number;
  enrichedCoverage: number;
  themes: {
    code: number;
    name: string;
    documentCount: number;
    share: number;
  }[];
}

export interface CompatibilityPreference {
  themeCode: number;
  weight: number;
}

export interface CompatibilityRequest {
  source: 'CAMARA';
  period?: { startYear: number; endYear: number };
  themeSource: ThemeSourceMode;
  preferences: CompatibilityPreference[];
  limit?: number;
}

export interface MatchedTheme {
  code: number;
  name: string;
  userWeight: number;
  parliamentarianShare: number;
}

export interface CompatibilityEvidence {
  proposalId: number;
  themeCode: number;
  title: string;
  source: 'CAMARA';
  themeOrigin: 'OFFICIAL' | 'ML';
  decisionScore?: number;
  modelName?: string;
  modelVersion?: string;
}

export interface CompatibilityResult {
  position: number;
  parliamentarian: { id: number; name: string; party: string | null; uf: string | null };
  compatibility: number;
  compatibilityPercent: number;
  documentsAnalyzed: number;
  coverage: number;
  matchedThemes: MatchedTheme[];
  evidence: CompatibilityEvidence[];
}

export interface CompatibilityResponse {
  source: 'CAMARA';
  period: { startYear: number; endYear: number };
  themeSource: ThemeSourceMode;
  method: 'cosine_similarity';
  results: CompatibilityResult[];
  summary: {
    parliamentariansConsidered: number;
    profilesCompared: number;
    profilesExcludedWithoutThemes: number;
    documentsAnalyzed: number;
    documentsWithThemes: number;
    documentsWithOfficialThemes: number;
    documentsWithMLThemes: number;
    coverage: number;
    officialCoverage: number;
    enrichedCoverage: number;
    themesObserved: number;
  };
}
