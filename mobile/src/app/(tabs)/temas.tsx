import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, TextInputField } from '@/components/Field';
import { PageIntro, Screen } from '@/components/Screen';
import { EmptyState, ErrorBox, Icon, Loading } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { normalizeText } from '@/lib/presentation';
import { themeColorFor } from '@/lib/theme-colors';
import { isRequestCancelled } from '@/services/api';
import { getThemes } from '@/services/themes-cache';
import type { TemaOficial } from '@/types/api';

export default function ThemesScreen() {
  const [themes, setThemes] = useState<TemaOficial[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const loadedThemes = await getThemes(controller.signal);
      if (controller.signal.aborted) return;
      setThemes(loadedThemes);
    } catch (loadError) {
      if (!isRequestCancelled(loadError)) setError((loadError as Error).message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => request.current?.abort();
  }, [load]);

  const normalized = normalizeText(filter.trim());
  const filtered = themes.filter((theme) =>
    normalizeText(
      `${theme.code} ${theme.name} ${theme.description || ''} ${(theme.examples || []).join(' ')}`,
    ).includes(normalized),
  );

  return (
    <Screen>
      <PageIntro
        eyebrow="Vocabulário legislativo"
        title="32 assuntos para entender o debate"
        lead="Esta é a taxonomia oficial da Câmara usada para organizar proposições, compor perfis de atuação e apoiar a busca por temas."
      />

      <View style={styles.searchRow}>
        <Field label="Encontrar um tema" style={{ flex: 1, minWidth: 240 }}>
          <TextInputField
            icon="search"
            value={filter}
            onChangeText={setFilter}
            placeholder="Ex.: educação, saúde, meio ambiente"
            returnKeyType="search"
          />
        </Field>
        <View style={styles.searchCount}>
          <Text style={styles.searchCountStrong}>{filtered.length}</Text>
          <Text style={styles.searchCountSpan}>tema(s) visível(is)</Text>
        </View>
      </View>

      <ErrorBox message={error} onRetry={() => void load()} />
      {loading ? (
        <Loading label="Carregando temas oficiais" />
      ) : (
        <View style={styles.themesGrid}>
          {filtered.map((theme, index) => {
            const color = themeColorFor(index);
            return (
              <Pressable
                key={theme.code}
                accessibilityRole="button"
                accessibilityLabel={`Entender tema ${theme.name}`}
                onPress={() =>
                  router.push({
                    pathname: '/tema/[code]',
                    params: { code: String(theme.code), name: theme.name, index: String(index) },
                  })
                }
                style={({ pressed }) => [styles.themeCard, pressed && { opacity: 0.85 }]}
              >
                <View style={[styles.themeRing, { borderColor: color }]} />
                <Text style={[styles.themeCode, { color }]}>
                  {String(theme.code).padStart(2, '0')}
                </Text>
                <Text style={styles.themeName}>{theme.name}</Text>
                <Text style={styles.themeSummary} numberOfLines={3}>
                  {theme.description || 'Explicação indisponível nesta versão da API.'}
                </Text>
                <View style={styles.themeCardFooter}>
                  <View style={[styles.themeLine, { backgroundColor: color }]} />
                  <View style={styles.themeFooterLabel}>
                    <Text style={[styles.themeFooterText, { color }]}>Entender</Text>
                    <Icon name="chevron-right" size={15} color={color} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {!loading && !filtered.length && !error ? (
        <EmptyState title="Nenhum tema encontrado">
          Tente uma palavra mais curta ou pesquise pelo código oficial.
        </EmptyState>
      ) : null}

      <View style={styles.taxonomyNote}>
        <Icon name="book" size={26} color={Palette.navy} />
        <View style={{ flex: 1 }}>
          <Text style={styles.taxonomyTitle}>Um vocabulário comum</Text>
          <Text style={styles.taxonomyText}>
            Os códigos preservam a referência da fonte oficial. Uma mesma proposição
            pode ter mais de um tema, por isso as distribuições não representam
            posições favoráveis ou contrárias.
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 30,
    marginBottom: 30,
  },
  searchCount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingBottom: 10,
  },
  searchCountStrong: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 32,
    fontWeight: '500',
  },
  searchCountSpan: {
    color: Palette.muted,
    fontSize: 12,
  },
  themesGrid: {
    gap: 13,
  },
  themeCard: {
    minHeight: 145,
    justifyContent: 'flex-start',
    padding: 24,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 18,
    backgroundColor: Palette.white,
    overflow: 'hidden',
    shadowColor: '#09233a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 1,
  },
  themeRing: {
    position: 'absolute',
    right: -40,
    bottom: -55,
    width: 110,
    height: 110,
    borderWidth: 18,
    borderRadius: 55,
    opacity: 0.13,
  },
  themeCode: {
    fontFamily: Fonts.mono,
    fontSize: 12,
    fontWeight: '800',
  },
  themeName: {
    maxWidth: 210,
    marginVertical: 10,
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 21,
    fontWeight: '500',
    lineHeight: 23,
  },
  themeSummary: {
    marginBottom: 18,
    color: Palette.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  themeCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  themeLine: {
    width: 35,
    height: 3,
    borderRadius: 2,
  },
  themeFooterLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  themeFooterText: {
    fontSize: 11,
    fontWeight: '800',
  },
  taxonomyNote: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 35,
    padding: 24,
    borderLeftWidth: 4,
    borderLeftColor: Palette.yellow,
    backgroundColor: Palette.white,
  },
  taxonomyTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 21,
    fontWeight: '500',
  },
  taxonomyText: {
    marginTop: 4,
    color: Palette.muted,
    fontSize: 14,
    lineHeight: 21,
  },
});
