import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Screen } from '@/components/Screen';
import {
  Button,
  Card,
  Eyebrow,
  ErrorBox,
  Icon,
  Loading,
  SourceBadge,
  TextLink,
} from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { formatDate, formatNumber } from '@/lib/presentation';
import { api, extractList, isRequestCancelled } from '@/services/api';
import { getThemes } from '@/services/themes-cache';
import type { Proposicao } from '@/types/api';

interface Stats {
  deputados: number | null;
  senadores: number | null;
  proposicoes: number | null;
}

const INITIAL_STATS: Stats = { deputados: null, senadores: null, proposicoes: null };

const JOURNEY = [
  {
    number: '01',
    icon: 'file' as const,
    variant: 'blue' as const,
    title: 'O que está sendo proposto?',
    description:
      'Leia e filtre os resumos oficiais de projetos da Câmara e do Senado.',
    link: 'Ver proposições',
    route: '/proposicoes' as const,
  },
  {
    number: '02',
    icon: 'users' as const,
    variant: 'green' as const,
    title: 'Como atua meu representante?',
    description: 'Consulte autoria, temas, votos e participação em órgãos.',
    link: 'Conhecer representantes',
    route: '/representantes' as const,
  },
  {
    number: '03',
    icon: 'compass' as const,
    variant: 'yellow' as const,
    title: 'Quem atua nos temas que importam?',
    description:
      'Escolha assuntos e veja quais deputados concentram atuação nesses temas.',
    link: 'Explorar atuação por temas',
    route: '/afinidade' as const,
  },
];

export default function HomeScreen() {
  const [stats, setStats] = useState<Stats>(INITIAL_STATS);
  const [highlights, setHighlights] = useState<Proposicao[]>([]);
  const [themeCount, setThemeCount] = useState(32);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    const options = { signal: controller.signal };
    const results = await Promise.allSettled([
      api.deputados(1, 1, options),
      api.senadores(1, 1, options),
      api.proposicoes({ page: 1, limit: 3, source: 'CAMARA' }, options),
      api.proposicoes({ page: 1, limit: 3, source: 'SENADO' }, options),
      getThemes(controller.signal),
    ]).then((settled) => {
      if (controller.signal.aborted) return null;
      const [deputies, senators, chamber, senate, themes] = settled;
      setStats({
        deputados: deputies.status === 'fulfilled' ? deputies.value.pagination.total : null,
        senadores: senators.status === 'fulfilled' ? senators.value.pagination.total : null,
        proposicoes: chamber.status === 'fulfilled' ? chamber.value.pagination.total : null,
      });
      if (themes.status === 'fulfilled' && themes.value.length) {
        setThemeCount(themes.value.length);
      }
      const items = [chamber, senate]
        .filter((result) => result.status === 'fulfilled')
        .flatMap((result) => extractList<Proposicao>(result.value).data)
        .sort(
          (a, b) =>
            new Date(b.dataApresentacao || 0).getTime() -
            new Date(a.dataApresentacao || 0).getTime(),
        )
        .slice(0, 3);
      setHighlights(items);
      return settled;
    });
    if (!results || controller.signal.aborted) return;
    const failures = results.filter(
      (result, index) =>
        index < 4 && result.status === 'rejected' && !isRequestCancelled(result.reason),
    );
    if (failures.length) {
      setError(
        'Parte da visão geral não pôde ser carregada. Os dados disponíveis continuam visíveis.',
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);

  function submitSearch() {
    router.push({ pathname: '/proposicoes', params: { q: query } });
  }

  return (
    <Screen>
      <LinearGradient
        colors={[Palette.heroFrom, Palette.heroVia, Palette.heroTo]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={styles.hero}
      >
        <Eyebrow light>Congresso Nacional em dados</Eyebrow>
        <Text style={styles.heroTitle}>Acompanhe quem decide e o que está em debate.</Text>
        <Text style={styles.heroLead}>
          Projetos, votações, temas e atuação parlamentar reunidos em uma leitura
          pública, direta e sem jargão desnecessário.
        </Text>
        <View style={styles.heroSearch}>
          <Icon name="search" size={18} color={Palette.navy} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Busque nesta página por educação, saúde..."
            placeholderTextColor={Palette.placeholder}
            style={styles.heroInput}
            returnKeyType="search"
            onSubmitEditing={submitSearch}
            accessibilityLabel="Buscar nas proposições da primeira página"
          />
          <Button variant="accent" onPress={submitSearch}>
            Explorar
          </Button>
        </View>
        <Text style={styles.searchNote}>
          A busca textual filtra a página consultada. Use ano e tipo para refinar.
        </Text>
        <Hemicycle />
      </LinearGradient>

      <View style={styles.numbersBand}>
        {[
          { label: 'Deputados na base', value: stats.deputados },
          { label: 'Senadores na base', value: stats.senadores },
          { label: 'Proposições da Câmara', value: stats.proposicoes },
          { label: 'Temas analisados', value: themeCount },
        ].map((item, index) => (
          <View
            key={item.label}
            style={[
              styles.statCell,
              index % 2 === 0 && styles.statCellRightBorder,
              index < 2 && styles.statCellBottomBorder,
            ]}
          >
            <Text style={styles.statLabel}>{item.label}</Text>
            <Text style={styles.statValue}>{formatNumber(item.value)}</Text>
          </View>
        ))}
      </View>

      {loading ? <Loading label="Carregando visão geral" /> : null}
      <ErrorBox message={error} onRetry={() => void load()} />

      <View style={styles.section}>
        <Eyebrow>Comece por uma pergunta</Eyebrow>
        <Text style={styles.sectionTitle}>O que você quer entender?</Text>
        <Text style={styles.sectionLead}>
          Escolha um caminho e vá direto aos dados que respondem à sua dúvida.
        </Text>
        <View style={styles.journeyGrid}>
          {JOURNEY.map((item) => (
            <Pressable
              key={item.number}
              accessibilityRole="button"
              onPress={() => router.push(item.route)}
              style={({ pressed }) => [
                styles.journeyCard,
                item.variant === 'blue' && { backgroundColor: Palette.sky },
                item.variant === 'green' && { backgroundColor: Palette.greenSoft },
                item.variant === 'yellow' && { backgroundColor: Palette.yellowSoft },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.journeyIcon}>
                <Icon name={item.icon} size={20} color={Palette.white} />
              </View>
              <Text style={styles.journeyNumber}>{item.number}</Text>
              <Text style={styles.journeyTitle}>{item.title}</Text>
              <Text style={styles.journeyDescription}>{item.description}</Text>
              <View style={styles.journeyLink}>
                <Text style={styles.journeyLinkText}>{item.link}</Text>
                <Icon name="chevron-right" size={16} color={Palette.navyDeep} />
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      {highlights.length ? (
        <View style={styles.section}>
          <Eyebrow>Registros recentes</Eyebrow>
          <Text style={styles.sectionTitle}>Na base legislativa</Text>
          <TextLink onPress={() => router.push('/proposicoes')}>Consultar todas</TextLink>
          <View style={styles.highlightList}>
            {highlights.map((proposal, index) => (
              <Pressable
                key={`${proposal.source}-${proposal.externalId}`}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/proposicao/[source]/[id]',
                    params: { source: proposal.source, id: String(proposal.externalId) },
                  })
                }
                style={({ pressed }) => [pressed && { opacity: 0.8 }]}
              >
                <Card style={styles.highlightCard}>
                  <Text style={styles.highlightIndex}>
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <View style={styles.metaRow}>
                      <SourceBadge source={proposal.source} />
                      <Text style={styles.metaDate}>
                        {formatDate(proposal.dataApresentacao)}
                      </Text>
                    </View>
                    <Text style={styles.highlightTitle}>
                      {proposal.tipo} {proposal.numero}/{proposal.ano}
                    </Text>
                    <Text style={styles.highlightText} numberOfLines={2}>
                      {proposal.ementa || proposal.descricao || 'Resumo não informado.'}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <LinearGradient
        colors={[Palette.methodFrom, Palette.green]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.methodBanner}
      >
        <View style={styles.methodIcon}>
          <Icon name="database" size={28} color={Palette.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Eyebrow>De onde vêm os dados</Eyebrow>
          <Text style={styles.methodTitle}>Fontes oficiais, método visível.</Text>
          <Text style={styles.methodText}>
            Cadastros, proposições, votos e órgãos vêm das bases da Câmara e do Senado.
            A inteligência artificial complementa a classificação temática da Câmara e
            nunca transforma similaridade em recomendação eleitoral.
          </Text>
          <Button
            variant="light"
            style={styles.methodButton}
            onPress={() => router.push('/temas')}
          >
            Entender os temas
          </Button>
        </View>
      </LinearGradient>
    </Screen>
  );
}

function Hemicycle() {
  return (
    <View style={styles.hemicycle} accessibilityRole="image" aria-label="Representação gráfica do plenário do Congresso">
      <View
        style={[
          styles.arc,
          {
            width: 280,
            height: 280,
            borderRadius: 140,
            borderWidth: 12,
            bottom: 6,
            borderTopColor: 'rgba(220, 236, 245, 0.30)',
            borderLeftColor: 'rgba(220, 236, 245, 0.30)',
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
          },
        ]}
      />
      <View
        style={[
          styles.arc,
          {
            width: 215,
            height: 215,
            borderRadius: 108,
            borderWidth: 14,
            bottom: 16,
            borderTopColor: 'rgba(220, 236, 245, 0.55)',
            borderLeftColor: 'rgba(220, 236, 245, 0.55)',
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
          },
        ]}
      />
      <View
        style={[
          styles.arc,
          {
            width: 165,
            height: 165,
            borderRadius: 83,
            borderWidth: 14,
            bottom: 24,
            borderTopColor: 'rgba(242, 193, 79, 0.75)',
            borderLeftColor: 'rgba(242, 193, 79, 0.75)',
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
          },
        ]}
      />
      <View
        style={[
          styles.arc,
          {
            width: 120,
            height: 120,
            borderRadius: 60,
            borderWidth: 16,
            bottom: 30,
            borderTopColor: Palette.yellow,
            borderLeftColor: Palette.yellow,
            borderRightColor: 'transparent',
            borderBottomColor: 'transparent',
          },
        ]}
      />
      <View style={styles.speakerShadow}>
        <View style={styles.speakerMark} />
      </View>
      <View style={styles.hemicycleCaption}>
        <Text style={styles.hemicycleCaptionLabel}>Dados públicos</Text>
        <Text style={styles.hemicycleCaptionValue}>2 Casas</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    paddingHorizontal: 22,
    paddingTop: 38,
    paddingBottom: 24,
    shadowColor: '#09233a',
    shadowOffset: { width: 0, height: 30 },
    shadowOpacity: 0.22,
    shadowRadius: 40,
    elevation: 6,
    overflow: 'hidden',
  },
  heroTitle: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 46,
    fontWeight: '500',
    letterSpacing: -2.3,
    lineHeight: 49,
    marginBottom: 20,
  },
  heroLead: {
    color: Palette.heroText,
    fontSize: 17,
    lineHeight: 25,
  },
  heroSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 26,
    paddingVertical: 8,
    paddingLeft: 17,
    paddingRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    borderRadius: 15,
    backgroundColor: Palette.white,
  },
  heroInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 6,
    color: Palette.navy,
    fontSize: 15,
  },
  searchNote: {
    marginTop: 9,
    marginLeft: 2,
    color: '#8da6b6',
    fontSize: 11,
    lineHeight: 16,
  },
  hemicycle: {
    height: 290,
    marginTop: 18,
    marginBottom: 8,
    overflow: 'hidden',
  },
  arc: {
    position: 'absolute',
    alignSelf: 'center',
  },
  speakerShadow: {
    position: 'absolute',
    right: '30%',
    bottom: '26%',
    padding: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  speakerMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 8,
    borderColor: Palette.white,
  },
  hemicycleCaption: {
    position: 'absolute',
    top: '8%',
    left: 0,
    borderLeftWidth: 2,
    borderColor: Palette.yellow,
    paddingLeft: 14,
    paddingVertical: 12,
  },
  hemicycleCaptionLabel: {
    color: '#a9bac5',
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  hemicycleCaptionValue: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 27,
    fontWeight: '500',
  },
  numbersBand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 0,
    marginHorizontal: 15,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: Palette.line,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    overflow: 'hidden',
  },
  statCell: {
    width: '50%',
    paddingVertical: 20,
    paddingHorizontal: 18,
  },
  statCellRightBorder: {
    borderRightWidth: 1,
    borderRightColor: Palette.line,
  },
  statCellBottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
  },
  statLabel: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  statValue: {
    marginTop: 5,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 32,
    fontWeight: '500',
  },
  section: {
    marginTop: 56,
  },
  sectionTitle: {
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 32,
    fontWeight: '500',
    lineHeight: 35,
    marginBottom: 12,
  },
  sectionLead: {
    color: Palette.muted,
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 24,
    maxWidth: 430,
  },
  journeyGrid: {
    gap: 18,
  },
  journeyCard: {
    minHeight: 245,
    position: 'relative',
    padding: 30,
    borderWidth: 1,
    borderColor: 'rgba(16, 47, 77, 0.08)',
    borderRadius: 22,
    shadowColor: '#09233a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.05,
    shadowRadius: 15,
    elevation: 1,
  },
  journeyIcon: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: Palette.navy,
    shadowColor: '#09233a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 9,
    elevation: 3,
  },
  journeyNumber: {
    position: 'absolute',
    top: 25,
    right: 25,
    fontFamily: Fonts.mono,
    fontSize: 12,
    color: Palette.navyDeep,
  },
  journeyTitle: {
    marginTop: 25,
    maxWidth: 280,
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 29,
    fontWeight: '500',
    lineHeight: 31,
    marginBottom: 10,
  },
  journeyDescription: {
    maxWidth: 310,
    color: Palette.navyDeep,
    fontSize: 15,
    lineHeight: 22,
    opacity: 0.76,
  },
  journeyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 'auto',
    paddingTop: 20,
  },
  journeyLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: Palette.navyDeep,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 9,
    marginBottom: 8,
  },
  metaDate: {
    color: Palette.muted,
    fontSize: 12,
  },
  highlightCard: {
    flexDirection: 'row',
    gap: 18,
    padding: 20,
    shadowOpacity: 0,
    elevation: 0,
  },
  highlightIndex: {
    color: Palette.green,
    fontFamily: Fonts.serif,
    fontSize: 34,
    fontWeight: '500',
  },
  highlightTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 22,
    fontWeight: '500',
    marginBottom: 5,
  },
  highlightText: {
    color: Palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  highlightList: {
    gap: 10,
    marginTop: 4,
  },
  methodBanner: {
    marginTop: 56,
    padding: 28,
    borderRadius: 24,
    gap: 18,
    shadowColor: Palette.green,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 4,
  },
  methodIcon: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 29,
  },
  methodTitle: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 35,
    fontWeight: '500',
    lineHeight: 38,
    marginBottom: 8,
  },
  methodText: {
    color: Palette.methodText,
    fontSize: 15,
    lineHeight: 23,
  },
  methodButton: {
    alignSelf: 'flex-start',
    marginTop: 18,
  },
});
