import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Palette } from '@/constants/theme';
import { Eyebrow, Icon } from '@/components/ui';

export function Screen({
  children,
  style,
  contentContainerStyle,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      style={[styles.screen, style]}
      contentContainerStyle={[styles.screenContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function PageIntro({
  eyebrow,
  title,
  lead,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
}) {
  return (
    <View style={styles.intro}>
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <Text style={styles.introTitle}>{title}</Text>
      {lead ? <Text style={styles.introLead}>{lead}</Text> : null}
    </View>
  );
}

export function DetailHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.detailHeader, { paddingTop: insets.top + 10 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        hitSlop={10}
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
        onPress={() => router.back()}
      >
        <Icon name="chevron-left" size={24} color={Palette.white} />
      </Pressable>
      <Text style={styles.detailTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.paper,
  },
  screenContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 56,
  },
  intro: {
    marginBottom: 28,
  },
  introTitle: {
    color: Palette.navyDeep,
    fontFamily: Fonts.serif,
    fontSize: 36,
    fontWeight: '500',
    letterSpacing: -1.5,
    lineHeight: 40,
    marginBottom: 14,
  },
  introLead: {
    color: Palette.muted,
    fontSize: 16,
    lineHeight: 25,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: Palette.navyDeep,
  },
  backButton: {
    padding: 6,
  },
  detailTitle: {
    flex: 1,
    color: Palette.white,
    fontFamily: Fonts.serif,
    fontSize: 19,
    fontWeight: '600',
  },
});
