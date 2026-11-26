import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, TextInputField } from '@/components/Field';
import { DetailHeader, Screen } from '@/components/Screen';
import { Button, Eyebrow, Icon, Loading, TextLink, type IconName } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { formatDate, formatNumber, formatPercent, safeExternalUrl } from '@/lib/presentation';
import { api, isRequestCancelled } from '@/services/api';
import type {
  Casa,
  EstatisticasResponse,
  Orgao,
  Paginated,
  ParlamentarDetail,
  PerfilTematico,
  Proposicao,
  ThemeSourceMode,
  Votacao,
} from '@/types/api';

const TODAY = new Date().toISOString().slice(0, 10);
const DEFAULT_START = `${new Date().getFullYear() - 3}-01-01`;

function getInitialPeriod(context: { startYear?: string; endYear?: string }) {
  if (context.startYear && context.endYear) {
    return { start: `${context.startYear}-01-01`, end: `${context.endYear}-12-31` };
  }
  return { start: DEFAULT_START, end: TODAY };
}

interface ProfileDetail {
  base: ParlamentarDetail;
  proposals: Paginated<Proposicao> | null;
  stats: EstatisticasResponse | null;
  votes: Paginated<Votacao> | null;
  bodies: Paginated<Orgao> | null;
  profile: PerfilTematico | null;
  warnings: string[];
}

function valueOf<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === 'fulfilled' ? result.value : null;
}

function isTruncated(result: { data?: unknown[]; pagination?: { total?: number } } | null) {
  return Number(result?.pagination?.total || 0) > (result?.data?.length || 0);
}

function percentWidth(value: number | string): `${number}%` {
  const numeric =
    typeof value === 'number' ? value : Number(String(value).replace('%', ''));
  if (!Number.isFinite(numeric)) return '0%';
  return `${Math.min(100, Math.max(0, numeric))}%`;
}

function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={{ flex: 1 }}>
        <Eyebrow style={styles.sectionEyebrow}>{eyebrow}</Eyebrow>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

function Metric({ icon, value, label }: { icon: IconName; value?: number; label: string }) {
  return (
    <View style={styles.metricCard}>
      <Icon name={icon} size={20} color={Palette.green} />
      <View style={{ flex: 1 }}>
        <Text style={styles.metricValue}>{value ?? 0}</Text>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
    </View>
  );
}

export default function ParlamentarDetailScreen() {
  const params = useLocalSearchParams<{
    house: string;
    id: string;
    nome?: string;
    partido?: string;
    uf?: string;
    foto?: string;
    startYear?: string;
    endYear?: string;
    themeSource?: string;
  }>();
  const house: Casa = params.house === 'senadores' ? 'senadores' : 'deputados';
  const externalId = Number(params.id);

  const initialPerson: ParlamentarDetail = {
    externalId,
    nome: params.nome || 'Representante',
    partido: params.partido || '',
    uf: params.uf || '',
    fotoUrl: params.foto || null,
  };

  const [period, setPeriod] = useState(() =>
    getInitialPeriod({ startYear: params.startYear, endYear: params.endYear }),
  );
  const [themeSource, setThemeSource] = useState<ThemeSourceMode>(
    params.themeSource === 'official' ? 'official' : 'enriched',
  );
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const detailRequest = useRef(0);
  const detailAbort = useRef<AbortController | null>(null);
  const profileAbort = useRef<AbortController | null>(null);

  const loadDetail = useCallback(
    async (
      nextPeriod: { start: string; end: string },
      nextThemeSource: ThemeSourceMode,
      person: ParlamentarDetail,
    ) => {
      const requestId = ++detailRequest.current;
      detailAbort.current?.abort();
      const controller = new AbortController();
      detailAbort.current = controller;
      setLoading(true);
      const options = { signal: controller.signal };
      const requests: Promise<unknown>[] = [
        house === 'deputados' ? api.deputado(externalId, options) : api.senador(externalId, options),
        house === 'deputados'
          ? api.proposicoesDeputado(externalId, 1, 6, options)
          : api.proposicoesSenador(externalId, 1, 6, options),
        api.estatisticas(house, externalId, nextPeriod.start, nextPeriod.end, options),
        api.votacoes(house, externalId, nextPeriod.start, nextPeriod.end, 1, 6, options),
        api.orgaos(house, externalId, nextPeriod.start, nextPeriod.end, 1, 6, options),
      ];
      if (house === 'deputados') {
        requests.push(
          api.perfilTematico(
            externalId,
            {
              themeSource: nextThemeSource,
              startYear: Number(nextPeriod.start.slice(0, 4)),
              endYear: Number(nextPeriod.end.slice(0, 4)),
            },
            options,
          ),
        );
      }
      const [base, proposals, stats, votes, bodies, profile] = await Promise.allSettled(
        requests,
      );
      if (requestId !== detailRequest.current || controller.signal.aborted) return;
      const baseValue = valueOf(base) as { data?: ParlamentarDetail } | ParlamentarDetail | null;
      const baseDetail =
        (baseValue ? (baseValue as { data?: ParlamentarDetail }).data : undefined) ||
        (baseValue as ParlamentarDetail) ||
        person;
      setDetail({
        base: baseDetail,
        proposals: valueOf(proposals) as Paginated<Proposicao> | null,
        stats: valueOf(stats) as EstatisticasResponse | null,
        votes: valueOf(votes) as Paginated<Votacao> | null,
        bodies: valueOf(bodies) as Paginated<Orgao> | null,
        profile: house === 'deputados' ? (valueOf(profile) as PerfilTematico | null) : null,
        warnings: [base, proposals, stats, votes, bodies, profile]
          .filter((result) => result.status === 'rejected')
          .map((result) => (result as PromiseRejectedResult).reason?.message)
          .filter(Boolean) as string[],
      });
      setLoading(false);
    },
    [externalId, house],
  );

  useEffect(() => {
    void loadDetail(period, themeSource, initialPerson);
    return () => {
      detailRequest.current += 1;
      detailAbort.current?.abort();
      profileAbort.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadDetail]);

  async function applyPeriod() {
    if (period.start > period.end) return;
    await loadDetail(period, themeSource, initialPerson);
  }

  async function changeThemeSource(nextSource: ThemeSourceMode) {
    setThemeSource(nextSource);
    profileAbort.current?.abort();
    const controller = new AbortController();
    profileAbort.current = controller;
    setLoading(true);
    try {
      const profile = await api.perfilTematico(
        externalId,
        {
          themeSource: nextSource,
          startYear: Number(period.start.slice(0, 4)),
          endYear: Number(period.end.slice(0, 4)),
        },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setDetail((current) => (current ? { ...current, profile } : current));
    } catch (profileError) {
      if (isRequestCancelled(profileError)) return;
      setDetail((current) =>
        current
          ? { ...current, warnings: [...current.warnings, (profileError as Error).message] }
          : current,
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const periodInvalid = period.start > period.end;
  const startYearLabel = period.start.slice(0, 4);
  const endYearLabel = period.end.slice(0, 4);

  return (
    <View style={styles.root}>
      <DetailHeader title="Perfil do representante" />
      <View style={styles.hero}>
        <Eyebrow light style={styles.heroEyebrow}>
          {house === 'deputados' ? 'Câmara dos Deputados' : 'Senado Federal'}
        </Eyebrow>
        <Text style={styles.heroName}>{params.nome || initialPerson.nome}</Text>
        <Text style={styles.heroMeta}>
          {params.partido || 'Partido não informado'} · {params.uf || 'UF não informada'}
        </Text>
      </View>

      <Screen style={styles.body} contentContainerStyle={styles.bodyContent}>
        {loading ? <Loading label="Consultando atuação e indicadores" /> : null}
        {detail?.warnings.length ? (
          <Notice>
            Alguns conjuntos ainda não estão disponíveis para este período. Os dados
            carregados continuam abaixo.
          </Notice>
        ) : null}

        {detail ? (
          <>
            <View style={styles.profileStrip}>
              {[
                { label: 'Nome civil', value: detail.base?.nomeCivil || 'Não informado' },
                { label: 'Situação', value: detail.base?.situacao || 'Não informada' },
                { label: 'Contato institucional', value: detail.base?.email || 'Não informado' },
                { label: 'ID oficial', value: String(externalId) },
              ].map((item) => (
                <View key={item.label} style={styles.stripCell}>
                  <Text style={styles.stripLabel}>{item.label}</Text>
                  <Text style={styles.stripValue}>{item.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.periodForm}>
              <View>
                <Eyebrow style={styles.periodEyebrow}>Recorte da atividade</Eyebrow>
                <Text style={styles.periodNote}>
                  As contagens refletem somente dados sincronizados no período.
                </Text>
              </View>
              <Field label="De">
                <TextInputField
                  value={period.start}
                  onChangeText={(value) =>
                    setPeriod((current) => ({ ...current, start: value }))
                  }
                  placeholder="AAAA-MM-DD"
                  keyboardType="number-pad"
                  maxLength={10}
                />
              </Field>
              <Field label="Até">
                <TextInputField
                  value={period.end}
                  onChangeText={(value) => setPeriod((current) => ({ ...current, end: value }))}
                  placeholder="AAAA-MM-DD"
                  keyboardType="number-pad"
                  maxLength={10}
                />
              </Field>
              <Button disabled={periodInvalid} onPress={() => void applyPeriod()}>
                Atualizar
              </Button>
            </View>
            {house === 'deputados' ? (
              <Text style={styles.contextNote}>
                Os indicadores usam as datas exatas acima. O perfil temático considera anos
                completos, de {startYearLabel} a {endYearLabel}, conforme o contrato da API.
              </Text>
            ) : null}

            {detail.stats ? (
              <View style={styles.section}>
                <SectionHeading eyebrow="Indicadores objetivos" title="Atividade no período" />
                <View style={styles.metricGrid}>
                  <Metric
                    icon="file-text"
                    value={detail.stats.estatisticas.proposicoes}
                    label="propostas"
                  />
                  <Metric
                    icon="check-square"
                    value={detail.stats.estatisticas.votacoes}
                    label="votações"
                  />
                  <Metric
                    icon="building"
                    value={detail.stats.estatisticas.comissoesOrgaos}
                    label="órgãos"
                  />
                  <Metric
                    icon="book"
                    value={detail.stats.estatisticas.temasDistintos}
                    label="temas distintos"
                  />
                </View>
                {detail.stats.temas.length ? (
                  <View style={styles.topicBars}>
                    {detail.stats.temas.slice(0, 6).map((theme) => (
                      <View key={theme.codTema} style={styles.topicRow}>
                        <View style={styles.topicRowHead}>
                          <Text style={styles.topicName} numberOfLines={1}>
                            {theme.tema}
                          </Text>
                          <Text style={styles.topicCount}>{theme.quantidade}</Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: percentWidth(
                                  (theme.quantidade / detail.stats!.temas[0].quantidade) *
                                    100,
                                ),
                              },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}

            {house === 'deputados' && detail.profile ? (
              <View style={[styles.section, styles.profileSection]}>
                <SectionHeading
                  eyebrow="Perfil temático"
                  title="Onde concentra sua autoria ou coautoria"
                >
                  <View style={styles.segmented}>
                    {(
                      [
                        { value: 'enriched', label: 'Oficiais + análise automática' },
                        { value: 'official', label: 'Somente temas oficiais' },
                      ] as const
                    ).map((option) => {
                      const active = themeSource === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => void changeThemeSource(option.value)}
                          style={({ pressed }) => [
                            styles.segmentButton,
                            active && styles.segmentButtonActive,
                            pressed && !active && { opacity: 0.7 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.segmentText,
                              active && styles.segmentTextActive,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </SectionHeading>
                <View style={styles.coverageLine}>
                  <Text style={styles.coverageChip}>
                    {formatNumber(detail.profile.documentsAnalyzed)} propostas analisadas
                  </Text>
                  <Text style={styles.coverageChip}>
                    {formatPercent(detail.profile.coverage)} com tema
                  </Text>
                  <Text style={styles.coverageChip}>
                    {detail.profile.period.startYear}–{detail.profile.period.endYear}
                  </Text>
                </View>
                <View style={styles.profileTopics}>
                  {detail.profile.themes.slice(0, 8).map((theme) => (
                    <View key={theme.code}>
                      <View style={styles.topicRowHead}>
                        <Text style={styles.topicName} numberOfLines={1}>
                          {theme.name}
                        </Text>
                        <Text style={styles.topicCount}>{formatPercent(theme.share)}</Text>
                      </View>
                      <View style={[styles.barTrack, styles.barTrackSmall]}>
                        <View
                          style={[styles.barFill, { width: percentWidth(theme.share * 100) }]}
                        />
                      </View>
                      <Text style={styles.topicSmall}>{theme.documentCount} propostas</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionHeading eyebrow="Decisões nominais" title="Votações registradas" />
              {detail.votes?.data.length ? (
                <View style={styles.timelineList}>
                  {detail.votes.data.map((vote, index, all) => (
                    <View key={vote.votacaoExternalId} style={styles.timelineItem}>
                      <View
                        style={[
                          styles.timelineLeft,
                          index === all.length - 1 && { borderBottomWidth: 0 },
                        ]}
                      >
                        <View style={styles.timelineDot} />
                      </View>
                      <View style={styles.timelineContent}>
                        <View style={styles.timelineHead}>
                          <Text style={styles.timelineTitle}>{vote.voto}</Text>
                          <Text style={styles.timelineDate}>{formatDate(vote.data)}</Text>
                        </View>
                        <Text style={styles.timelineText}>
                          {vote.descricao ||
                            vote.resultado ||
                            `Votação ${vote.votacaoExternalId}`}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.mutedText}>Nenhuma votação sincronizada para o período.</Text>
              )}
              {isTruncated(detail.votes) ? (
                <Text style={styles.limitNote}>
                  Exibindo {detail.votes?.data.length} de {detail.votes?.pagination.total}{' '}
                  votações.
                </Text>
              ) : null}
            </View>

            <View style={styles.section}>
              <SectionHeading
                eyebrow="Participação institucional"
                title="Órgãos e comissões"
              />
              {detail.bodies?.data.length ? (
                <View style={styles.bodyList}>
                  {detail.bodies.data.map((body) => (
                    <View
                      key={`${body.orgaoExternalId}-${body.funcao}-${body.inicio}`}
                      style={styles.bodyItem}
                    >
                      <View style={styles.bodySigla}>
                        <Text style={styles.bodySiglaText}>{body.sigla}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.bodyName}>{body.nome}</Text>
                        <Text style={styles.bodyMeta}>
                          {body.funcao || 'Função não informada'} · desde{' '}
                          {formatDate(body.inicio)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.mutedText}>
                  Nenhuma participação sincronizada para o período.
                </Text>
              )}
              {isTruncated(detail.bodies) ? (
                <Text style={styles.limitNote}>
                  Exibindo {detail.bodies?.data.length} de {detail.bodies?.pagination.total}{' '}
                  participações.
                </Text>
              ) : null}
            </View>

            <View style={styles.section}>
              <SectionHeading
                eyebrow="Produção legislativa"
                title="Propostas de autoria ou coautoria"
              />
              {detail.proposals?.data.length ? (
                <View style={styles.authoredList}>
                  {detail.proposals.data.map((proposal) => {
                    const sourceUrl = safeExternalUrl(proposal.urlFonte);
                    return (
                      <View
                        key={`${proposal.source}-${proposal.externalId}`}
                        style={styles.authoredCard}
                      >
                        <Text style={styles.authoredTitle}>
                          {proposal.tipo} {proposal.numero}/{proposal.ano}
                        </Text>
                        <Text style={styles.authoredText}>
                          {proposal.ementa || proposal.descricao || 'Resumo não informado.'}
                        </Text>
                        {sourceUrl ? (
                          <TextLink
                            icon="external-link"
                            style={styles.authoredLink}
                            onPress={() => void WebBrowser.openBrowserAsync(sourceUrl)}
                          >
                            Fonte oficial
                          </TextLink>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.mutedText}>
                  Nenhuma proposta sincronizada para este representante.
                </Text>
              )}
              {isTruncated(detail.proposals) ? (
                <Text style={styles.limitNote}>
                  Exibindo {detail.proposals?.data.length} de{' '}
                  {detail.proposals?.pagination.total} propostas.
                </Text>
              ) : null}
            </View>

            {house === 'senadores' ? (
              <Notice>
                O perfil temático e a busca por atuação temática estão disponíveis apenas para
                deputados, pois o modelo atual usa a taxonomia oficial da Câmara.
              </Notice>
            ) : null}
          </>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.navyDeep,
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 26,
    backgroundColor: Palette.navyDeep,
  },
  heroEyebrow: {
    marginBottom: 10,
  },
  heroName: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
    lineHeight: 38,
    marginBottom: 6,
  },
  heroMeta: {
    color: '#bed0db',
    fontSize: 14,
  },
  body: {
    backgroundColor: Palette.surface,
  },
  bodyContent: {
    paddingTop: 22,
    paddingBottom: 56,
  },
  notice: {
    marginBottom: 18,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: Palette.yellow,
    backgroundColor: Palette.yellowSoft,
  },
  noticeText: {
    color: '#6b5316',
    fontSize: 13,
    lineHeight: 19,
  },
  profileStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
    marginBottom: 22,
  },
  stripCell: {
    width: '50%',
    minWidth: 0,
    padding: 14,
    borderRightWidth: 1,
    borderColor: Palette.line,
  },
  stripLabel: {
    color: Palette.muted,
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  stripValue: {
    marginTop: 5,
    color: Palette.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  periodForm: {
    gap: 12,
    padding: 18,
    borderRadius: 12,
    backgroundColor: Palette.paper,
  },
  periodEyebrow: {
    marginBottom: 6,
  },
  periodNote: {
    color: Palette.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  contextNote: {
    marginTop: 14,
    color: Palette.ink,
    fontSize: 13,
    lineHeight: 19,
  },
  section: {
    marginTop: 30,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 20,
    marginBottom: 24,
  },
  sectionEyebrow: {
    marginBottom: 7,
  },
  sectionTitle: {
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 25,
    fontWeight: '500',
    lineHeight: 28,
  },
  metricGrid: {
    gap: 10,
  },
  metricCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 10,
  },
  metricValue: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 25,
    fontWeight: '500',
  },
  metricLabel: {
    color: Palette.muted,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  topicBars: {
    marginTop: 20,
    gap: 12,
  },
  topicRow: {
    gap: 5,
  },
  topicRowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topicName: {
    flex: 1,
    color: Palette.navy,
    fontSize: 11,
  },
  topicCount: {
    color: Palette.navy,
    fontSize: 11,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e3e9e8',
    overflow: 'hidden',
  },
  barTrackSmall: {
    height: 5,
    marginVertical: 5,
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.green,
  },
  profileSection: {
    marginTop: 34,
    paddingTop: 26,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  segmented: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    padding: 5,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 10,
    backgroundColor: Palette.white,
  },
  segmentButton: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 7,
  },
  segmentButtonActive: {
    backgroundColor: Palette.navy,
  },
  segmentText: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '800',
  },
  segmentTextActive: {
    color: Palette.white,
  },
  coverageLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 15,
  },
  coverageChip: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: Palette.paper,
    color: Palette.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  profileTopics: {
    gap: 13,
  },
  topicSmall: {
    color: Palette.muted,
    fontSize: 11,
  },
  timelineList: {
    gap: 4,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 8,
  },
  timelineLeft: {
    width: 15,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
    paddingBottom: 17,
  },
  timelineDot: {
    width: 9,
    height: 9,
    marginTop: 5,
    borderRadius: 5,
    backgroundColor: Palette.green,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 17,
  },
  timelineHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  timelineTitle: {
    color: Palette.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  timelineDate: {
    color: Palette.muted,
    fontSize: 10,
  },
  timelineText: {
    marginTop: 4,
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  bodyList: {
    gap: 9,
  },
  bodyItem: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 8,
  },
  bodySigla: {
    width: 50,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.navy,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  bodySiglaText: {
    color: Palette.white,
    fontFamily: Fonts.mono,
    fontSize: 10,
    textAlign: 'center',
  },
  bodyName: {
    color: Palette.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  bodyMeta: {
    marginTop: 2,
    color: Palette.muted,
    fontSize: 10,
  },
  authoredList: {
    gap: 10,
  },
  authoredCard: {
    padding: 15,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 9,
  },
  authoredTitle: {
    color: Palette.navy,
    fontSize: 14,
    fontWeight: '800',
  },
  authoredText: {
    marginVertical: 6,
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  authoredLink: {
    alignSelf: 'flex-start',
  },
  mutedText: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  limitNote: {
    marginTop: 10,
    color: Palette.muted,
    fontSize: 11,
  },
});
