import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, TextInputField } from '@/components/Field';
import { PageIntro, Screen } from '@/components/Screen';
import { Select, type SelectOption } from '@/components/Select';
import { Button, ErrorBox, Eyebrow, Icon, Loading, TextLink } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import {
  buildCompatibilityPayload,
  formatNumber,
  formatPercent,
  getAvailableThemes,
  toDisplayPercent,
} from '@/lib/presentation';
import { api, isRequestCancelled } from '@/services/api';
import { getThemes } from '@/services/themes-cache';
import type {
  CompatibilityResponse,
  CompatibilityResult,
  ThemeSourceMode,
  TemaOficial,
} from '@/types/api';

let nextPickId = 1;
const createPick = () => ({ id: nextPickId++, themeCode: '', weight: '3' });

const WEIGHT_OPTIONS: SelectOption[] = [
  { value: '1', label: '1 · menor' },
  { value: '2', label: '2' },
  { value: '3', label: '3 · média' },
  { value: '4', label: '4' },
  { value: '5', label: '5 · máxima' },
];

const SOURCE_OPTIONS: SelectOption[] = [
  { value: 'enriched', label: 'Oficiais + análise automática' },
  { value: 'official', label: 'Somente oficiais' },
];

const LIMIT_OPTIONS: SelectOption[] = [3, 5, 10, 15, 20].map((value) => ({
  value: String(value),
  label: `${value} deputados`,
}));

function percentWidth(value: number): `${number}%` {
  return `${Math.min(100, Math.max(0, value))}%`;
}

function StepCard({
  number,
  heading,
  subheading,
  counter,
  children,
}: {
  number: string;
  heading: string;
  subheading: string;
  counter?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <View style={styles.stepContent}>
        <View style={styles.stepHeading}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>{heading}</Text>
            <Text style={styles.stepSubtitle}>{subheading}</Text>
          </View>
          {counter ? <Text style={styles.stepCounter}>{counter}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

export default function CompatibilityScreen() {
  const [themes, setThemes] = useState<TemaOficial[]>([]);
  const [picks, setPicks] = useState(() => [createPick()]);
  const [limit, setLimit] = useState('5');
  const [themeSource, setThemeSource] = useState<ThemeSourceMode>('enriched');
  const [startYear, setStartYear] = useState('2023');
  const [endYear, setEndYear] = useState('2025');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CompatibilityResponse | null>(null);
  const [themesLoading, setThemesLoading] = useState(true);
  const [themesError, setThemesError] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [openEvidence, setOpenEvidence] = useState<number | null>(null);
  const themesAbort = useRef<AbortController | null>(null);
  const submitAbort = useRef<AbortController | null>(null);

  const loadThemes = useCallback(async () => {
    themesAbort.current?.abort();
    const controller = new AbortController();
    themesAbort.current = controller;
    setThemesLoading(true);
    setThemesError('');
    try {
      const loadedThemes = await getThemes(controller.signal);
      if (!controller.signal.aborted) setThemes(loadedThemes);
    } catch (loadError) {
      if (!isRequestCancelled(loadError)) setThemesError((loadError as Error).message);
    } finally {
      if (!controller.signal.aborted) setThemesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThemes();
    return () => themesAbort.current?.abort();
  }, [loadThemes]);

  useEffect(() => () => submitAbort.current?.abort(), []);

  function updatePick(index: number, patch: { themeCode?: string; weight?: string }) {
    setInvalidField('');
    setError('');
    setResult(null);
    setPicks((current) =>
      current.map((pick, pickIndex) => (pickIndex === index ? { ...pick, ...patch } : pick)),
    );
  }

  async function submit() {
    setError('');
    setResult(null);
    if (!picks.some((pick) => pick.themeCode)) {
      setError('Escolha pelo menos um tema para encontrar deputados.');
      setInvalidField('theme');
      return;
    }
    if (Number(startYear) > Number(endYear)) {
      setError('O ano inicial precisa ser menor ou igual ao ano final.');
      setInvalidField('period');
      return;
    }
    submitAbort.current?.abort();
    const controller = new AbortController();
    submitAbort.current = controller;
    setInvalidField('');
    setLoading(true);
    try {
      const payload = buildCompatibilityPayload({
        picks,
        limit: Number(limit),
        themeSource,
        startYear,
        endYear,
      });
      setResult(await api.compatibilidade(payload, { signal: controller.signal }));
    } catch (submitError) {
      if (!isRequestCancelled(submitError)) setError((submitError as Error).message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const chosenCount = picks.filter((pick) => pick.themeCode).length;
  const addDisabled = themesLoading || picks.length >= 10 || picks.length >= themes.length;

  function openProfile(item: CompatibilityResult) {
    router.push({
      pathname: '/parlamentar/[house]/[id]',
      params: {
        house: 'deputados',
        id: String(item.parliamentarian.id),
        nome: item.parliamentarian.name,
        partido: item.parliamentarian.party || '',
        uf: item.parliamentarian.uf || '',
        startYear: String(result?.period.startYear || ''),
        endYear: String(result?.period.endYear || ''),
        themeSource: result?.themeSource || 'enriched',
      },
    });
  }

  return (
    <Screen>
      <PageIntro
        eyebrow="Atuação por temas"
        title="Veja quem atua nos assuntos do seu interesse"
        lead="Escolha temas e encontre deputados cujas propostas registradas se concentram nesses assuntos."
      />

      <View style={styles.layout}>
        <View style={styles.form}>
          <StepCard
            number="1"
            heading="Escolha temas de interesse"
            subheading="Selecione até 10 temas sem repetição."
            counter={`${chosenCount}/10 escolhidos`}
          >
            <View style={styles.preferenceList}>
              {picks.map((pick, index) => {
                const available = getAvailableThemes(themes, picks, index).map((theme) => ({
                  value: String(theme.code),
                  label: theme.name,
                }));
                return (
                  <View key={pick.id}>
                    <Select
                      label={`Tema ${index + 1}`}
                      value={pick.themeCode}
                      options={available}
                      placeholder="Escolha um assunto"
                      onChange={(value) => updatePick(index, { themeCode: value })}
                    />
                    <View style={styles.preferenceRow}>
                      <View style={{ flex: 1 }}>
                        <Select
                          label="Importância"
                          value={pick.weight}
                          options={WEIGHT_OPTIONS}
                          onChange={(value) => updatePick(index, { weight: value })}
                        />
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remover tema ${index + 1}`}
                        disabled={picks.length === 1}
                        onPress={() => {
                          setInvalidField('');
                          setError('');
                          setResult(null);
                          setPicks((current) =>
                            current.filter((_, pickIndex) => pickIndex !== index),
                          );
                        }}
                        style={({ pressed }) => [
                          styles.removeButton,
                          picks.length === 1 && { opacity: 0.4 },
                          pressed && { opacity: 0.6 },
                        ]}
                      >
                        <Icon name="x" size={18} color={Palette.navy} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            <TextLink
              icon="plus"
              disabled={addDisabled}
              style={styles.addTheme}
              onPress={() => setPicks((current) => [...current, createPick()])}
            >
              Adicionar outro tema
            </TextLink>
            {themesLoading ? <Loading label="Carregando temas disponíveis" /> : null}
            <ErrorBox
              message={themesError}
              onRetry={() => void loadThemes()}
              retryLabel="Tentar carregar temas novamente"
            />
          </StepCard>

          <StepCard
            number="2"
            heading="Defina o recorte"
            subheading="Consulte perfis produzidos para um mesmo período."
          >
            <View style={styles.periodGrid}>
              <View style={styles.periodCell}>
                <Field label="Ano inicial">
                  <TextInputField
                    value={startYear}
                    onChangeText={(value) => {
                      setStartYear(value.replace(/[^0-9]/g, ''));
                      setResult(null);
                      setInvalidField('');
                    }}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="2023"
                    aria-invalid={invalidField === 'period'}
                  />
                </Field>
              </View>
              <View style={styles.periodCell}>
                <Field label="Ano final">
                  <TextInputField
                    value={endYear}
                    onChangeText={(value) => {
                      setEndYear(value.replace(/[^0-9]/g, ''));
                      setResult(null);
                      setInvalidField('');
                    }}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="2025"
                    aria-invalid={invalidField === 'period'}
                  />
                </Field>
              </View>
              <View style={styles.periodCell}>
                <Select
                  label="Fonte dos temas"
                  value={themeSource}
                  options={SOURCE_OPTIONS}
                  onChange={(value) => {
                    setThemeSource(value as ThemeSourceMode);
                    setResult(null);
                  }}
                />
              </View>
              <View style={styles.periodCell}>
                <Select
                  label="Quantidade de resultados"
                  value={limit}
                  options={LIMIT_OPTIONS}
                  onChange={(value) => {
                    setLimit(value);
                    setResult(null);
                  }}
                />
              </View>
            </View>
          </StepCard>

          <ErrorBox message={error} />

          <Button
            variant="accent"
            icon="compass"
            style={styles.submit}
            disabled={loading}
            onPress={() => void submit()}
          >
            {loading ? 'Buscando atuação...' : 'Encontrar deputados'}
          </Button>
        </View>

        <View style={styles.aside}>
          <Eyebrow light style={styles.asideEyebrow}>
            Como interpretar
          </Eyebrow>
          <Text style={styles.asideTitle}>Uma busca baseada em registros.</Text>
          <Text style={styles.asideText}>
            A proximidade considera a frequência dos temas nas propostas de autoria ou
            coautoria. Não mede qualidade, ideologia ou concordância em votos.
          </Text>
          <View style={styles.asideList}>
            {[
              { term: 'Universo', value: 'Deputados federais' },
              { term: 'Método', value: 'Similaridade de cosseno' },
              { term: 'Evidência', value: 'Propostas de autoria ou coautoria' },
            ].map((row) => (
              <View key={row.term} style={styles.asideRow}>
                <Text style={styles.asideTerm}>{row.term}</Text>
                <Text style={styles.asideValue}>{row.value}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {loading ? <Loading label="Consultando perfis temáticos" /> : null}

      {result ? (
        <View style={styles.rankingSection}>
          <View style={styles.rankingHeader}>
            <View style={{ flex: 1 }}>
              <Eyebrow>Resultado da busca</Eyebrow>
              <Text style={styles.rankingTitle}>
                Deputados com maior proximidade temática
              </Text>
              <Text style={styles.rankingPeriod}>
                {result.period.startYear}–{result.period.endYear} ·{' '}
                {result.themeSource === 'enriched'
                  ? 'temas oficiais e automáticos'
                  : 'somente temas oficiais'}
              </Text>
            </View>
            <View style={styles.rankingSummary}>
              <Text style={styles.rankingSummaryStrong}>
                {formatNumber(result.summary.profilesCompared) === '—'
                  ? 0
                  : formatNumber(result.summary.profilesCompared)}
              </Text>
              <Text style={styles.rankingSummarySpan}>perfis analisados</Text>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            {[
              {
                value: formatNumber(result.summary.parliamentariansConsidered),
                label: 'deputados considerados',
              },
              {
                value: formatNumber(result.summary.documentsAnalyzed),
                label: 'proposições analisadas',
              },
              { value: formatPercent(result.summary.coverage), label: 'cobertura temática' },
              { value: String(result.summary.themesObserved), label: 'temas observados' },
            ].map((cell) => (
              <View key={cell.label} style={styles.summaryCell}>
                <Text style={styles.summaryStrong}>{cell.value}</Text>
                <Text style={styles.summarySpan}>{cell.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.rankingList}>
            {result.results.map((item) => {
              const percent = toDisplayPercent(item.compatibilityPercent);
              const evidenceOpen = openEvidence === item.position;
              return (
                <View key={item.parliamentarian.id} style={styles.rankingCard}>
                  <View style={styles.rankPosition}>
                    <Text style={styles.rankPositionHash}>#</Text>
                    <Text style={styles.rankPositionText}>{item.position}</Text>
                  </View>
                  <View style={styles.rankMain}>
                    <View style={styles.rankTitle}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rankName}>{item.parliamentarian.name}</Text>
                        <Text style={styles.rankMeta}>
                          {item.parliamentarian.party || 'Partido não informado'} ·{' '}
                          {item.parliamentarian.uf || 'UF não informada'} ·{' '}
                          {item.documentsAnalyzed} proposições
                        </Text>
                      </View>
                      <View style={styles.rankScore}>
                        <Text style={styles.rankScoreValue}>{percent}%</Text>
                        <Text style={styles.rankScoreLabel}>proximidade temática</Text>
                      </View>
                    </View>
                    <View style={styles.scoreBar}>
                      <View style={[styles.scoreBarFill, { width: percentWidth(percent) }]} />
                    </View>
                    <View style={styles.matchedThemes}>
                      {(item.matchedThemes || []).map((theme) => (
                        <View key={theme.code} style={styles.matchedTheme}>
                          <Text style={styles.matchedThemeName}>{theme.name}</Text>
                          <Text style={styles.matchedThemeMeta}>
                            peso {theme.userWeight} · {formatPercent(theme.parliamentarianShare)}{' '}
                            da atuação temática
                          </Text>
                        </View>
                      ))}
                    </View>
                    {item.evidence?.length ? (
                      <View style={styles.evidenceBox}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ expanded: evidenceOpen }}
                          onPress={() => setOpenEvidence(evidenceOpen ? null : item.position)}
                          style={({ pressed }) => [styles.evidenceToggle, pressed && { opacity: 0.6 }]}
                        >
                          <Text style={styles.evidenceToggleText}>
                            Ver evidências usadas ({item.evidence.length})
                          </Text>
                          <Icon
                            name={evidenceOpen ? 'chevron-up' : 'chevron-down'}
                            size={15}
                            color={Palette.blue}
                          />
                        </Pressable>
                        {evidenceOpen
                          ? item.evidence.map((evidence) => (
                              <View
                                key={`${evidence.proposalId}-${evidence.themeCode}`}
                                style={styles.evidenceItem}
                              >
                                <View style={styles.evidenceBadge}>
                                  <Text style={styles.evidenceBadgeText}>
                                    {evidence.themeOrigin === 'OFFICIAL'
                                      ? 'Tema oficial'
                                      : 'Tema por IA'}
                                  </Text>
                                </View>
                                <Text style={styles.evidenceTitle}>{evidence.title}</Text>
                                <Text style={styles.evidenceMeta}>
                                  Proposição {evidence.proposalId}
                                  {evidence.modelName ? ` · ${evidence.modelName}` : ''}
                                </Text>
                              </View>
                            ))
                          : null}
                      </View>
                    ) : null}
                    <Button
                      variant="primary"
                      size="small"
                      icon="chevron-right"
                      iconPosition="right"
                      style={styles.rankProfileButton}
                      accessibilityLabel={`Ver atuação completa de ${item.parliamentarian.name}`}
                      onPress={() => openProfile(item)}
                    >
                      Ver atuação completa
                    </Button>
                  </View>
                </View>
              );
            })}
          </View>
          {!result.results.length ? (
            <View style={styles.contextNote}>
              <Text style={styles.contextNoteText}>
                Nenhum perfil com temas suficientes foi encontrado para este recorte.
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  layout: {
    gap: 25,
  },
  form: {
    gap: 14,
  },
  stepCard: {
    flexDirection: 'row',
    gap: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 14,
    backgroundColor: Palette.white,
  },
  stepNumber: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: Palette.navy,
  },
  stepNumberText: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 19,
  },
  stepContent: {
    flex: 1,
    minWidth: 0,
  },
  stepHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 15,
    marginBottom: 20,
  },
  stepTitle: {
    marginBottom: 3,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 26,
    fontWeight: '500',
  },
  stepSubtitle: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  stepCounter: {
    color: Palette.green,
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
  },
  preferenceList: {
    gap: 14,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  removeButton: {
    width: 44,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.lineDark,
    borderRadius: 9,
    backgroundColor: Palette.white,
  },
  addTheme: {
    alignSelf: 'flex-start',
    marginTop: 14,
  },
  periodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 13,
  },
  periodCell: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 140,
  },
  submit: {
    width: '100%',
    minHeight: 58,
  },
  aside: {
    padding: 30,
    borderRadius: 14,
    backgroundColor: Palette.navyDeep,
  },
  asideEyebrow: {
    marginBottom: 12,
  },
  asideTitle: {
    marginBottom: 15,
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
    lineHeight: 35,
  },
  asideText: {
    color: '#bdcbd4',
    fontSize: 14,
    lineHeight: 21,
  },
  asideList: {
    marginTop: 30,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  asideRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.16)',
  },
  asideTerm: {
    color: '#9cb0bd',
    fontSize: 12,
  },
  asideValue: {
    flexShrink: 1,
    color: Palette.white,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  rankingSection: {
    marginTop: 72,
    paddingTop: 48,
    borderTopWidth: 1,
    borderTopColor: Palette.lineDark,
  },
  rankingHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 20,
    marginBottom: 25,
  },
  rankingTitle: {
    marginBottom: 7,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 36,
    fontWeight: '500',
    lineHeight: 40,
  },
  rankingPeriod: {
    color: Palette.muted,
    fontSize: 14,
  },
  rankingSummary: {
    alignItems: 'flex-start',
  },
  rankingSummaryStrong: {
    color: Palette.green,
    fontFamily: Fonts.serif,
    fontSize: 40,
    fontWeight: '500',
  },
  rankingSummarySpan: {
    color: Palette.muted,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 12,
    backgroundColor: Palette.white,
    overflow: 'hidden',
  },
  summaryCell: {
    width: '50%',
    padding: 17,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.line,
  },
  summaryStrong: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 25,
    fontWeight: '500',
  },
  summarySpan: {
    color: Palette.muted,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  rankingList: {
    gap: 12,
  },
  rankingCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 15,
    backgroundColor: Palette.white,
    overflow: 'hidden',
  },
  rankPosition: {
    width: 58,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    paddingTop: 25,
    backgroundColor: Palette.navy,
  },
  rankPositionHash: {
    color: Palette.yellow,
    fontFamily: Fonts.serif,
    fontSize: 14,
  },
  rankPositionText: {
    color: Palette.yellow,
    fontFamily: Fonts.serif,
    fontSize: 22,
  },
  rankMain: {
    flex: 1,
    minWidth: 0,
    padding: 17,
  },
  rankTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  rankName: {
    marginBottom: 4,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 26,
    fontWeight: '500',
    lineHeight: 30,
  },
  rankMeta: {
    color: Palette.muted,
    fontSize: 12,
  },
  rankScore: {
    alignItems: 'flex-start',
    marginTop: 12,
  },
  rankScoreValue: {
    color: Palette.green,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
  },
  rankScoreLabel: {
    color: Palette.muted,
    fontSize: 10,
    textTransform: 'uppercase',
  },
  scoreBar: {
    height: 6,
    marginVertical: 16,
    borderRadius: 999,
    backgroundColor: '#e3e9e8',
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Palette.green,
  },
  matchedThemes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  matchedTheme: {
    padding: 8,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 8,
    maxWidth: '100%',
  },
  matchedThemeName: {
    color: Palette.navy,
    fontSize: 12,
    fontWeight: '700',
  },
  matchedThemeMeta: {
    marginTop: 2,
    color: Palette.muted,
    fontSize: 10,
  },
  evidenceBox: {
    marginTop: 17,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  evidenceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 14,
    paddingBottom: 6,
  },
  evidenceToggleText: {
    color: Palette.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  evidenceItem: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: Palette.paper,
  },
  evidenceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: Palette.greenSoft,
  },
  evidenceBadgeText: {
    color: Palette.badgeCamara,
    fontFamily: Fonts.mono,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  evidenceTitle: {
    flexBasis: '100%',
    color: Palette.navy,
    fontSize: 13,
    fontWeight: '700',
  },
  evidenceMeta: {
    flexBasis: '100%',
    color: Palette.muted,
    fontSize: 11,
  },
  rankProfileButton: {
    alignSelf: 'flex-start',
    marginTop: 17,
  },
  contextNote: {
    marginTop: 15,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: Palette.yellow,
    backgroundColor: Palette.yellowSoft,
  },
  contextNoteText: {
    color: '#6b5316',
    fontSize: 13,
    lineHeight: 19,
  },
});
