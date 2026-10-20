import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, TextInputField } from '@/components/Field';
import { PageIntro, Screen } from '@/components/Screen';
import {
  EmptyState,
  ErrorBox,
  Icon,
  Loading,
  Pager,
} from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { formatNumber, normalizeText, safeExternalUrl } from '@/lib/presentation';
import { api, extractList, isRequestCancelled } from '@/services/api';
import type { Casa, Paginated, ParlamentarListItem } from '@/types/api';

const LIMIT = 12;

function PersonCard({
  person,
  house,
  onOpen,
}: {
  person: ParlamentarListItem;
  house: Casa;
  onOpen: (person: ParlamentarListItem) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const photoUrl = safeExternalUrl(person.fotoUrl);
  const initials = (person.nome || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(person)}
      style={({ pressed }) => [styles.personCard, pressed && { opacity: 0.8 }]}
    >
      <View style={styles.personPhoto}>
        {photoUrl && !imageFailed ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.personPhotoImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Text style={styles.personInitials}>{initials}</Text>
        )}
      </View>
      <View style={styles.personInfo}>
        <Text style={styles.personRole}>
          {house === 'deputados' ? 'Deputado(a) federal' : 'Senador(a)'}
        </Text>
        <Text style={styles.personName}>{person.nome}</Text>
        <Text style={styles.personMeta}>
          {person.partido || 'Sem partido informado'} · {person.uf || 'UF não informada'}
        </Text>
      </View>
      <View style={styles.personArrow}>
        <Icon name="chevron-right" size={17} color={Palette.blue} />
      </View>
    </Pressable>
  );
}

export default function ParliamentariansScreen() {
  const [house, setHouse] = useState<Casa>('deputados');
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [list, setList] = useState<ParlamentarListItem[]>([]);
  const [pagination, setPagination] = useState<Paginated<ParlamentarListItem>['pagination'] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const listRequest = useRef(0);
  const listAbort = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    const requestId = ++listRequest.current;
    listAbort.current?.abort();
    const controller = new AbortController();
    listAbort.current = controller;
    setLoading(true);
    setError('');
    setList([]);
    setPagination(null);
    try {
      const response =
        house === 'deputados'
          ? await api.deputados(page, LIMIT, { signal: controller.signal })
          : await api.senadores(page, LIMIT, { signal: controller.signal });
      const parsed = extractList<ParlamentarListItem>(response);
      if (requestId === listRequest.current) {
        setList(parsed.data);
        setPagination(parsed.pagination);
      }
    } catch (loadError) {
      if (requestId === listRequest.current && !isRequestCancelled(loadError)) {
        setError((loadError as Error).message);
      }
    } finally {
      if (requestId === listRequest.current) setLoading(false);
    }
  }, [house, page]);

  useEffect(() => {
    void load();
    return () => listAbort.current?.abort();
  }, [load]);

  const normalizedQuery = normalizeText(query.trim());
  const visible = normalizedQuery
    ? list.filter((person) =>
        normalizeText(`${person.nome} ${person.partido || ''} ${person.uf || ''}`).includes(
          normalizedQuery,
        ),
      )
    : list;

  function open(person: ParlamentarListItem) {
    router.push({
      pathname: '/parlamentar/[house]/[id]',
      params: {
        house,
        id: String(person.externalId),
        nome: person.nome,
        partido: person.partido || '',
        uf: person.uf || '',
        foto: safeExternalUrl(person.fotoUrl) || '',
      },
    });
  }

  return (
    <Screen>
      <PageIntro
        eyebrow="Pessoas e atuação"
        title="Conheça seus representantes"
        lead="Consulte dados cadastrais, produção legislativa, votações nominais e participação em comissões e órgãos das duas Casas."
      />

      <View style={styles.sourceSwitch} accessibilityLabel="Escolher Casa legislativa">
        {(
          [
            { value: 'deputados', label: 'Câmara dos Deputados' },
            { value: 'senadores', label: 'Senado Federal' },
          ] as const
        ).map((option) => {
          const active = house === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setHouse(option.value);
                setPage(1);
                setQuery('');
              }}
              style={({ pressed }) => [
                styles.sourceSwitchButton,
                active && styles.sourceSwitchButtonActive,
                pressed && !active && { opacity: 0.7 },
              ]}
            >
              <Text style={[styles.sourceSwitchText, active && styles.sourceSwitchTextActive]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.toolbar}>
        <Field label="Filtrar nesta página" style={{ flex: 1 }}>
          <TextInputField
            icon="search"
            value={query}
            onChangeText={setQuery}
            placeholder="Nome, partido ou UF"
            returnKeyType="search"
          />
        </Field>
        <View style={styles.resultCount}>
          <Text style={styles.resultCountStrong}>
            {pagination ? formatNumber(pagination.total) : '—'}
          </Text>
          <Text style={styles.resultCountSpan}>
            {house === 'deputados' ? 'deputados na base' : 'senadores na base'}
          </Text>
        </View>
      </View>

      <ErrorBox message={error} onRetry={() => void load()} />
      {loading ? (
        <Loading label="Carregando representantes" />
      ) : (
        <View style={styles.peopleGrid}>
          {visible.map((person) => (
            <PersonCard
              key={`${house}-${person.externalId}`}
              person={person}
              house={house}
              onOpen={open}
            />
          ))}
        </View>
      )}
      {!loading && !visible.length && !error ? (
        <EmptyState title="Nenhum representante nesta página">
          Limpe o filtro ou avance pelas páginas da lista.
        </EmptyState>
      ) : null}
      <Pager
        page={pagination?.page || page}
        totalPages={pagination?.totalPages || 0}
        onChange={setPage}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sourceSwitch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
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
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 25,
    marginBottom: 28,
  },
  resultCount: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 9,
    paddingBottom: 10,
  },
  resultCountStrong: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 31,
    fontWeight: '500',
  },
  resultCountSpan: {
    color: Palette.muted,
    fontSize: 12,
  },
  peopleGrid: {
    gap: 14,
  },
  personCard: {
    minHeight: 124,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 17,
    backgroundColor: Palette.white,
    overflow: 'hidden',
  },
  personPhoto: {
    width: 86,
    minHeight: 124,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.navy,
  },
  personPhotoImage: {
    width: '100%',
    height: '100%',
    minHeight: 124,
  },
  personInitials: {
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 26,
  },
  personInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    padding: 16,
  },
  personRole: {
    color: Palette.green,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  personName: {
    marginVertical: 5,
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 19,
    lineHeight: 22,
  },
  personMeta: {
    color: Palette.muted,
    fontSize: 11,
  },
  personArrow: {
    justifyContent: 'center',
    paddingRight: 12,
  },
});
