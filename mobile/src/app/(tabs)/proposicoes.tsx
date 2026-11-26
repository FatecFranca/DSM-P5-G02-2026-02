import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Field, TextInputField, fieldStyles } from '@/components/Field';
import { PageIntro, Screen } from '@/components/Screen';
import {
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Icon,
  Loading,
  Pager,
  SourceBadge,
  TextLink,
  ThemeTag,
} from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { formatDate, formatNumber, normalizeText } from '@/lib/presentation';
import { api, extractList, isRequestCancelled } from '@/services/api';
import type { Paginated, PredictResponse, Proposicao, ProposicaoSource } from '@/types/api';

const PAGE_SIZE = 10;

export default function ClassifierScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const [filters, setFilters] = useState({ ano: '', tipo: '', source: 'CAMARA' as ProposicaoSource });
  const [query, setQuery] = useState(params.q || '');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Proposicao[]>([]);
  const [pagination, setPagination] = useState<Paginated<Proposicao>['pagination'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisText, setAnalysisText] = useState('');
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [predictionError, setPredictionError] = useState('');
  const [predicting, setPredicting] = useState(false);
  const listRequest = useRef(0);
  const listAbort = useRef<AbortController | null>(null);
  const predictionAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof params.q === 'string') {
      setQuery(params.q);
      setPage(1);
    }
  }, [params.q]);

  const load = useCallback(async () => {
    const requestId = ++listRequest.current;
    listAbort.current?.abort();
    const controller = new AbortController();
    listAbort.current = controller;
    setLoading(true);
    setError('');
    setItems([]);
    setPagination(null);
    try {
      const response = await api.proposicoes(
        {
          page,
          limit: PAGE_SIZE,
          ano: filters.ano || undefined,
          tipo: filters.tipo.trim() || undefined,
          source: filters.source,
        },
        { signal: controller.signal },
      );
      const list = extractList<Proposicao>(response);
      if (requestId === listRequest.current) {
        setItems(list.data);
        setPagination(list.pagination);
      }
    } catch (loadError) {
      if (requestId === listRequest.current && !isRequestCancelled(loadError)) {
        setError((loadError as Error).message);
      }
    } finally {
      if (requestId === listRequest.current) setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void load();
    return () => listAbort.current?.abort();
  }, [load]);

  async function analyzeText() {
    const text = analysisText.trim();
    if (!text) return;
    setPredicting(true);
    predictionAbort.current?.abort();
    const controller = new AbortController();
    predictionAbort.current = controller;
    setPrediction(null);
    setPredictionError('');
    try {
      setPrediction(await api.predict(text, { signal: controller.signal }));
    } catch (predictError) {
      if (!isRequestCancelled(predictError)) {
        setPredictionError((predictError as Error).message);
      }
    } finally {
      if (!controller.signal.aborted) setPredicting(false);
    }
  }

  const normalizedQuery = normalizeText(query.trim());
  const visibleItems = normalizedQuery
    ? items.filter((proposal) =>
        normalizeText(
          `${proposal.tipo} ${proposal.numero} ${proposal.ano} ${proposal.ementa} ${proposal.descricao} ${(proposal.autores || [])
            .map((author) => author.nome)
            .join(' ')}`,
        ).includes(normalizedQuery),
      )
    : items;

  return (
    <Screen>
      <PageIntro
        eyebrow="Consulta legislativa"
        title="Propostas em linguagem direta"
        lead="Consulte ementas oficiais da Câmara e do Senado. Uma ementa resume o objetivo de uma proposta, mas não substitui a leitura do texto integral."
      />

      <View style={styles.sourceSwitch}>
        {(
          [
            { value: 'CAMARA', label: 'Câmara dos Deputados' },
            { value: 'SENADO', label: 'Senado Federal' },
          ] as const
        ).map((option) => {
          const active = filters.source === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setFilters((current) => ({ ...current, source: option.value }));
                setPage(1);
              }}
              style={({ pressed }) => [
                styles.sourceSwitchButton,
                active && styles.sourceSwitchButtonActive,
                pressed && !active && { opacity: 0.7 },
              ]}
            >
              <Text
                style={[styles.sourceSwitchText, active && styles.sourceSwitchTextActive]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card style={styles.filterPanel}>
        <Field label="Buscar nesta página">
          <TextInputField
            icon="search"
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Palavra, número ou autoria"
            returnKeyType="search"
          />
        </Field>
        <View style={styles.filterRow}>
          <Field label="Ano" style={{ flex: 1 }}>
            <TextInputField
              value={filters.ano}
              onChangeText={(value) => {
                setFilters((current) => ({ ...current, ano: value.replace(/[^0-9]/g, '') }));
                setPage(1);
              }}
              keyboardType="number-pad"
              placeholder="2025"
              maxLength={4}
            />
          </Field>
          <Field label="Tipo" style={{ flex: 1 }}>
            <TextInputField
              value={filters.tipo}
              onChangeText={(value) => {
                setFilters((current) => ({ ...current, tipo: value.toUpperCase() }));
                setPage(1);
              }}
              placeholder="PL, PEC, MPV"
              maxLength={20}
              autoCapitalize="characters"
            />
          </Field>
        </View>
        <View style={styles.filterFootnote}>
          <Text style={styles.footnoteText}>
            {pagination ? formatNumber(pagination.total) : '—'} registros nesta consulta
          </Text>
          <Text style={styles.footnoteText}>
            A busca por palavra considera os {PAGE_SIZE} resultados da página atual.
          </Text>
        </View>
      </Card>

      <View style={styles.analysisDisclosure}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: analysisOpen }}
          onPress={() => setAnalysisOpen((open) => !open)}
          style={({ pressed }) => [styles.analysisToggle, pressed && { opacity: 0.75 }]}
        >
          <View style={styles.analysisIcon}>
            <Icon name="sparkle" size={20} color={Palette.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.analysisTitle}>Analisar um texto por tema</Text>
            <Text style={styles.analysisSubtitle}>
              Use o modelo experimental treinado com dados da Câmara
            </Text>
          </View>
          <Icon
            name="chevron-right"
            size={20}
            color={Palette.navy}
            style={[styles.analysisChevron, analysisOpen && styles.analysisChevronOpen]}
          />
        </Pressable>
        {analysisOpen ? (
          <View style={styles.analysisForm}>
            <Field label="Texto para análise">
              <TextInput
                value={analysisText}
                onChangeText={setAnalysisText}
                maxLength={5000}
                multiline
                placeholder="Cole uma ementa, proposta ou trecho de notícia..."
                placeholderTextColor={Palette.placeholder}
                style={[fieldStyles.input, fieldStyles.textarea]}
              />
            </Field>
            <View style={styles.formActions}>
              <Text style={styles.footnoteText}>
                {formatNumber(analysisText.length)} / 5.000 caracteres
              </Text>
              <Button
                disabled={!analysisText.trim() || predicting}
                onPress={() => void analyzeText()}
              >
                {predicting ? 'Analisando...' : 'Identificar temas'}
              </Button>
            </View>
            <ErrorBox message={predictionError} />
            {prediction ? (
              <View style={styles.predictionResult}>
                <View>
                  <Text style={styles.eyebrowResult}>Resultado experimental</Text>
                  <Text style={styles.predictionTitle}>
                    {prediction.labelCount || 0} tema(s) identificado(s)
                  </Text>
                </View>
                <View style={styles.tagList}>
                  {(prediction.labels || []).map((label) => (
                    <ThemeTag key={label.code} label={label.name} ai />
                  ))}
                  {!prediction.labelCount ? (
                    <Text style={styles.predictionEmpty}>
                      Nenhum tema superou o limite do modelo.
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.predictionNote}>
                  A margem técnica não é probabilidade. Modelo{' '}
                  {prediction.model?.name || 'não informado'}, versão{' '}
                  {prediction.model?.version || 'não informada'}.
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.resultsSection}>
        <View style={styles.resultsHeading}>
          <Text style={styles.resultsTitle}>Resultados</Text>
          <Text style={styles.resultsPage}>Página {pagination?.page || page}</Text>
        </View>
        <ErrorBox message={error} onRetry={() => void load()} />
        {loading ? (
          <Loading label="Carregando proposições" />
        ) : (
          <View style={styles.proposalList}>
            {visibleItems.map((proposal) => (
              <View
                key={`${proposal.source}-${proposal.externalId}`}
                style={styles.proposalItem}
              >
                <View style={styles.proposalRail}>
                  <Text style={styles.railTipo}>{proposal.tipo}</Text>
                  <Text style={styles.railNumero}>{proposal.numero}</Text>
                  <Text style={styles.railAno}>{proposal.ano}</Text>
                </View>
                <View style={styles.proposalContent}>
                  <View style={styles.metaRow}>
                    <SourceBadge source={proposal.source} />
                    <Text style={styles.metaText}>
                      {formatDate(proposal.dataApresentacao)}
                    </Text>
                    {proposal.situacao ? (
                      <Text style={styles.metaText}>{proposal.situacao}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.proposalTitle}>
                    {proposal.ementa || proposal.descricao || 'Ementa não informada'}
                  </Text>
                  {proposal.autores?.length ? (
                    <Text style={styles.byline}>
                      Autoria:{' '}
                      {proposal.autores
                        .slice(0, 3)
                        .map((author) => author.nome)
                        .join(', ')}
                      {proposal.autores.length > 3
                        ? ` e mais ${proposal.autores.length - 3}`
                        : ''}
                    </Text>
                  ) : null}
                  {proposal.temasOficiais?.length ? (
                    <View style={styles.tagList}>
                      {proposal.temasOficiais.map((theme) => (
                        <ThemeTag key={theme.codTema} label={theme.tema} />
                      ))}
                    </View>
                  ) : null}
                  <TextLink
                    onPress={() =>
                      router.push({
                        pathname: '/proposicao/[source]/[id]',
                        params: { source: proposal.source, id: String(proposal.externalId) },
                      })
                    }
                    icon="chevron-right"
                  >
                    Ver detalhes
                  </TextLink>
                </View>
              </View>
            ))}
          </View>
        )}
        {!loading && !visibleItems.length && !error ? (
          <EmptyState title="Nenhuma proposição nesta página">
            Remova a busca local ou ajuste o ano e o tipo consultados.
          </EmptyState>
        ) : null}
        <Pager
          page={pagination?.page || page}
          totalPages={pagination?.totalPages || 0}
          onChange={setPage}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sourceSwitch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    gap: 0,
    marginBottom: 20,
    padding: 5,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 12,
    backgroundColor: Palette.white,
  },
  sourceSwitchButton: {
    flex: 1,
    minWidth: 140,
    paddingHorizontal: 7,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  sourceSwitchButtonActive: {
    backgroundColor: Palette.navy,
  },
  sourceSwitchText: {
    color: Palette.muted,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  sourceSwitchTextActive: {
    color: Palette.white,
  },
  filterPanel: {
    gap: 16,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  filterFootnote: {
    gap: 4,
    marginTop: 2,
  },
  footnoteText: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  analysisDisclosure: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#b9d5ca',
    borderRadius: 20,
    backgroundColor: '#eef7f3',
    overflow: 'hidden',
  },
  analysisToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
  },
  analysisIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: Palette.green,
  },
  analysisTitle: {
    color: Palette.navy,
    fontSize: 15,
    fontWeight: '800',
  },
  analysisSubtitle: {
    marginTop: 2,
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  analysisChevron: {
    transform: [{ rotate: '90deg' }],
  },
  analysisChevronOpen: {
    transform: [{ rotate: '-90deg' }],
  },
  analysisForm: {
    padding: 4,
    paddingHorizontal: 18,
    paddingBottom: 22,
    gap: 16,
  },
  formActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  predictionResult: {
    gap: 14,
    padding: 20,
    borderRadius: 12,
    backgroundColor: Palette.white,
  },
  eyebrowResult: {
    color: Palette.green,
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  predictionTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 21,
    fontWeight: '500',
  },
  predictionNote: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  predictionEmpty: {
    color: Palette.muted,
    fontSize: 12,
  },
  resultsSection: {
    marginTop: 46,
  },
  resultsHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  resultsTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
  },
  resultsPage: {
    color: Palette.muted,
    fontSize: 13,
  },
  proposalList: {
    borderTopWidth: 1,
    borderTopColor: Palette.lineDark,
  },
  proposalItem: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 26,
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
  },
  proposalRail: {
    width: 70,
    alignSelf: 'flex-start',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 8,
    borderLeftWidth: 5,
    borderLeftColor: Palette.green,
    backgroundColor: Palette.white,
  },
  railTipo: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
    color: Palette.navy,
  },
  railNumero: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    lineHeight: 28,
    color: Palette.navy,
  },
  railAno: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
    color: Palette.navy,
  },
  proposalContent: {
    flex: 1,
    minWidth: 0,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 9,
    marginBottom: 4,
  },
  metaText: {
    color: Palette.muted,
    fontSize: 12,
  },
  proposalTitle: {
    marginTop: 10,
    marginBottom: 9,
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 25,
  },
  byline: {
    marginBottom: 12,
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  tagList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 4,
  },
});
