import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DetailHeader, Screen } from '@/components/Screen';
import { ErrorBox, Icon, Loading } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { isRequestCancelled } from '@/services/api';
import { getThemes, peekThemes } from '@/services/themes-cache';
import type { TemaOficial } from '@/types/api';
import { themeColorFor } from '@/lib/theme-colors';

export default function TemaDetailScreen() {
  const { code, name } = useLocalSearchParams<{ code: string; name?: string }>();
  const [theme, setTheme] = useState<TemaOficial | null>(() => {
    const cached = peekThemes().find((item) => String(item.code) === String(code));
    return cached || null;
  });
  const [index, setIndex] = useState<number>(() => {
    const cached = peekThemes();
    const found = cached.findIndex((item) => String(item.code) === String(code));
    return found >= 0 ? found : 0;
  });
  const [loading, setLoading] = useState(!theme);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const themes = await getThemes(controller.signal);
      if (controller.signal.aborted) return;
      const foundIndex = themes.findIndex((item) => String(item.code) === String(code));
      if (foundIndex >= 0) {
        setIndex(foundIndex);
        setTheme(themes[foundIndex]);
      }
    } catch (loadError) {
      if (!isRequestCancelled(loadError)) setError((loadError as Error).message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    if (!theme) void load();
    else setLoading(false);
    return () => request.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const color = themeColorFor(index);
  const title = theme?.name || (typeof name === 'string' ? name : 'Tema');
  const hasExplainer = Boolean(theme?.description && theme?.examples?.length);

  return (
    <View style={[styles.root, { borderTopColor: color }]}>
      <DetailHeader title="Tema" />
      <Screen style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={[styles.themeCode, { color }]}>Tema {String(code).padStart(2, '0')}</Text>
        <Text style={styles.title}>{title}</Text>

        <ErrorBox message={error} onRetry={() => void load()} />
        {loading ? <Loading label="Carregando tema" /> : null}

        {!loading && theme && hasExplainer ? (
          <>
            <Text style={styles.explainerLabel}>O que este tema significa</Text>
            <Text style={styles.explainerLead}>{theme.description}</Text>
            <Text style={[styles.explainerLabel, { marginTop: 30 }]}>
              Exemplos de assuntos
            </Text>
            <View style={styles.examplesGrid}>
              {(theme.examples || []).map((example) => (
                <View key={example} style={styles.exampleCard}>
                  <View style={[styles.exampleCheck, { backgroundColor: color }]}>
                    <Icon name="check" size={15} color={Palette.white} />
                  </View>
                  <Text style={styles.exampleText}>{example}</Text>
                </View>
              ))}
            </View>
            <View style={styles.editorialNote}>
              <Text style={styles.editorialNoteText}>
                Os exemplos são ilustrativos. Uma proposição pode tratar de mais de um
                tema, e a classificação não indica posição favorável ou contrária.
              </Text>
            </View>
          </>
        ) : null}

        {!loading && !hasExplainer && !error ? (
          <View style={styles.partialNotice}>
            <Text style={styles.partialNoticeText}>
              A explicação deste tema não está disponível nesta versão da API.
            </Text>
          </View>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderTopWidth: 5,
  },
  body: {
    backgroundColor: Palette.surface,
  },
  bodyContent: {
    paddingTop: 24,
    paddingBottom: 56,
  },
  themeCode: {
    fontFamily: Fonts.mono,
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    marginTop: 6,
    marginBottom: 4,
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 38,
    fontWeight: '500',
    lineHeight: 42,
  },
  explainerLabel: {
    marginTop: 28,
    color: Palette.navy,
    fontSize: 13,
    fontWeight: '700',
  },
  explainerLead: {
    marginTop: 10,
    color: Palette.muted,
    fontSize: 17,
    lineHeight: 27,
  },
  examplesGrid: {
    gap: 12,
    marginTop: 12,
  },
  exampleCard: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 17,
    borderRadius: 14,
    backgroundColor: Palette.paper,
  },
  exampleCheck: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  exampleText: {
    flex: 1,
    color: Palette.navy,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  editorialNote: {
    marginTop: 22,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: Palette.yellow,
    backgroundColor: Palette.yellowSoft,
  },
  editorialNoteText: {
    color: Palette.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  partialNotice: {
    marginTop: 24,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: Palette.yellow,
    backgroundColor: Palette.yellowSoft,
  },
  partialNoticeText: {
    color: '#6b5316',
    fontSize: 13,
    lineHeight: 19,
  },
});
