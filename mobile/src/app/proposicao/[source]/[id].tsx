import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DetailHeader, Screen } from '@/components/Screen';
import { Button, ErrorBox, Loading, ThemeTag } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import {
  buildProposalReading,
  formatDate,
  safeExternalUrl,
} from '@/lib/presentation';
import { api, isRequestCancelled } from '@/services/api';
import type { Proposicao } from '@/types/api';

export default function ProposicaoDetailScreen() {
  const { source, id } = useLocalSearchParams<{ source: string; id: string }>();
  const [proposal, setProposal] = useState<Proposicao | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const response = await api.proposicao(
        Number(id),
        source === 'SENADO' ? 'SENADO' : 'CAMARA',
        { signal: controller.signal },
      );
      setProposal(response.data);
    } catch (loadError) {
      if (!isRequestCancelled(loadError)) {
        setError((loadError as Error).message);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [id, source]);

  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);

  const reading = proposal ? buildProposalReading(proposal) : null;
  const sourceUrl = safeExternalUrl(proposal?.urlFonte);

  return (
    <View style={styles.root}>
      <DetailHeader title="Detalhe da proposição" />
      <Screen style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.title}>
          {proposal ? `${proposal.tipo} ${proposal.numero}/${proposal.ano}` : 'Proposição'}
        </Text>

        {loading ? <Loading label="Carregando proposição" /> : null}
        <ErrorBox message={error} onRetry={() => void load()} />

        {proposal && reading ? (
          <>
            <View style={styles.reading}>
              <Text style={styles.readingEyebrow}>Dados em ordem direta</Text>
              <Text style={styles.readingTitle}>Leitura rápida</Text>
              <Text style={styles.readingIntro}>
                Esta leitura reorganiza os dados oficiais sem acrescentar
                interpretações.
              </Text>
              <View style={styles.readingGrid}>
                <View style={[styles.readingCard, styles.readingCardMain]}>
                  <Text style={styles.readingLabel}>Em resumo</Text>
                  <Text style={styles.readingValueMain}>
                    {reading.summary || 'Não informado pela fonte oficial.'}
                  </Text>
                </View>
                {reading.detail ? (
                  <View style={[styles.readingCard, styles.readingCardMain]}>
                    <Text style={styles.readingLabel}>{reading.detailLabel}</Text>
                    <Text style={styles.readingValueMain}>{reading.detail}</Text>
                  </View>
                ) : null}
                <View style={styles.readingCard}>
                  <Text style={styles.readingLabel}>Situação agora</Text>
                  <Text style={styles.readingValue}>
                    {reading.status || 'Não informada pela fonte oficial.'}
                  </Text>
                </View>
                <View style={styles.readingCard}>
                  <Text style={styles.readingLabel}>Quem apresentou</Text>
                  <Text style={styles.readingValue}>
                    {reading.authors.join(', ') || 'Não informado pela fonte oficial.'}
                  </Text>
                </View>
                <View style={styles.readingCard}>
                  <Text style={styles.readingLabel}>Assuntos relacionados</Text>
                  <Text style={styles.readingValue}>
                    {reading.themes.join(', ') || 'Não informados pela fonte oficial.'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.dataGrid}>
              {[
                {
                  label: 'Casa',
                  value:
                    proposal.source === 'CAMARA'
                      ? 'Câmara dos Deputados'
                      : 'Senado Federal',
                },
                { label: 'Apresentação', value: formatDate(proposal.dataApresentacao) },
                { label: 'Situação', value: proposal.situacao || 'Não informada' },
                { label: 'ID oficial', value: String(proposal.externalId) },
              ].map((item) => (
                <View key={item.label} style={styles.dataCell}>
                  <Text style={styles.dataLabel}>{item.label}</Text>
                  <Text style={styles.dataValue}>{item.value}</Text>
                </View>
              ))}
            </View>

            {proposal.autores?.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Autoria</Text>
                <View style={styles.plainList}>
                  {proposal.autores.map((author, index) => (
                    <View
                      key={`${author.externalId || author.nome}-${index}`}
                      style={styles.plainRow}
                    >
                      <Text style={styles.plainName}>{author.nome}</Text>
                      <Text style={styles.plainMeta}>{author.tipo}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {proposal.temasOficiais?.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Temas oficiais</Text>
                <View style={styles.tagList}>
                  {proposal.temasOficiais.map((theme) => (
                    <ThemeTag key={theme.codTema} label={theme.tema} />
                  ))}
                </View>
              </View>
            ) : null}

            {sourceUrl ? (
              <Button
                icon="external-link"
                iconPosition="right"
                style={styles.externalButton}
                onPress={() => void WebBrowser.openBrowserAsync(sourceUrl)}
              >
                Abrir na fonte oficial
              </Button>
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
  body: {
    backgroundColor: Palette.surface,
  },
  bodyContent: {
    paddingTop: 24,
    paddingBottom: 56,
  },
  title: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
    lineHeight: 38,
    marginBottom: 18,
  },
  reading: {
    padding: 24,
    borderLeftWidth: 4,
    borderLeftColor: Palette.green,
    borderRadius: 0,
    backgroundColor: Palette.paper,
    marginBottom: 22,
  },
  readingEyebrow: {
    color: Palette.green,
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  readingTitle: {
    marginTop: 5,
    marginBottom: 4,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 28,
    fontWeight: '500',
  },
  readingIntro: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  readingGrid: {
    gap: 10,
    marginTop: 20,
  },
  readingCard: {
    padding: 15,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 10,
    backgroundColor: Palette.white,
  },
  readingCardMain: {
    borderLeftWidth: 0,
  },
  readingLabel: {
    marginBottom: 6,
    color: Palette.green,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  readingValue: {
    color: Palette.navy,
    fontSize: 13,
    lineHeight: 20,
  },
  readingValueMain: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 19,
    lineHeight: 27,
  },
  dataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  dataCell: {
    width: '48%',
    flexGrow: 1,
    padding: 13,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 8,
  },
  dataLabel: {
    color: Palette.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  dataValue: {
    marginTop: 5,
    color: Palette.navy,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  section: {
    marginTop: 30,
  },
  sectionTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 25,
    fontWeight: '500',
    marginBottom: 10,
  },
  plainList: {
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  plainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
  },
  plainName: {
    flex: 1,
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  plainMeta: {
    color: Palette.muted,
    fontSize: 13,
  },
  tagList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  externalButton: {
    marginTop: 25,
    alignSelf: 'flex-start',
  },
});
