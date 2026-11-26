import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { Fonts, Palette } from '@/constants/theme';

export type IconName = keyof typeof Feather.glyphMap | 'sparkle' | 'building';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

export function Icon({ name, size = 20, color = Palette.ink, style }: IconProps) {
  if (name === 'sparkle') {
    return (
      <MaterialCommunityIcons
        name="star-four-points-outline"
        size={size}
        color={color}
        style={style}
      />
    );
  }
  if (name === 'building') {
    return (
      <MaterialCommunityIcons
        name="office-building-outline"
        size={size}
        color={color}
        style={style}
      />
    );
  }
  return <Feather name={name} size={size} color={color} style={style} />;
}

export function Eyebrow({
  children,
  light,
  style,
}: {
  children: ReactNode;
  light?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[styles.eyebrow, light && styles.eyebrowLight, style]}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'accent' | 'light' | 'quiet';

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: Palette.navy, fg: Palette.white, border: Palette.navy },
  accent: { bg: Palette.yellow, fg: Palette.navyDeep, border: Palette.yellow },
  light: { bg: Palette.white, fg: Palette.navy, border: Palette.white },
  quiet: { bg: Palette.white, fg: Palette.navy, border: Palette.line },
};

interface ButtonProps extends Omit<PressableProps, 'style'> {
  variant?: ButtonVariant;
  size?: 'regular' | 'small';
  icon?: IconName;
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'regular',
  icon,
  iconPosition = 'left',
  style,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const colors = BUTTON_COLORS[variant];
  const iconColor = variant === 'primary' ? Palette.white : colors.fg;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        size === 'small' && styles.buttonSmall,
        { backgroundColor: colors.bg, borderColor: colors.border },
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}
      {...rest}
    >
      {icon && iconPosition === 'left' ? (
        <Icon name={icon} size={size === 'small' ? 14 : 16} color={iconColor} />
      ) : null}
      <Text
        style={[
          styles.buttonText,
          size === 'small' && styles.buttonTextSmall,
          { color: colors.fg },
        ]}
      >
        {children}
      </Text>
      {icon && iconPosition === 'right' ? (
        <Icon name={icon} size={size === 'small' ? 14 : 16} color={iconColor} />
      ) : null}
    </Pressable>
  );
}

export function TextLink({
  children,
  icon = 'chevron-right',
  style,
  ...rest
}: Omit<PressableProps, 'style'> & { children: ReactNode; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="link"
      style={({ pressed }) => [styles.textLink, pressed && { opacity: 0.6 }, style]}
      {...rest}
    >
      <Text style={styles.textLinkText}>{children}</Text>
      <Icon name={icon} size={15} color={Palette.blue} />
    </Pressable>
  );
}

export function Card({ style, children, ...rest }: ViewProps) {
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

export function ErrorBox({
  message,
  onRetry,
  retryLabel = 'Tentar novamente',
}: {
  message?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  if (!message) return null;
  return (
    <View style={styles.notice} accessibilityRole="alert">
      <View style={{ flex: 1 }}>
        <Text style={styles.noticeTitle}>Não foi possível carregar</Text>
        <Text style={styles.noticeText}>{message}</Text>
      </View>
      {onRetry ? (
        <Button variant="quiet" size="small" onPress={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </View>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.emptyState}>
      <Icon name="search" size={26} color={Palette.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{children}</Text>
    </View>
  );
}

export function Loading({ label = 'Carregando dados' }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityRole="progressbar">
      <ActivityIndicator size="small" color={Palette.green} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <View style={styles.pager}>
      <Button
        variant="quiet"
        size="small"
        disabled={page <= 1}
        onPress={() => onChange(page - 1)}
      >
        Anterior
      </Button>
      <Text style={styles.pagerText}>
        <Text style={styles.pagerStrong}>{page}</Text> de {totalPages}
      </Text>
      <Button
        variant="quiet"
        size="small"
        disabled={page >= totalPages}
        onPress={() => onChange(page + 1)}
      >
        Próxima
      </Button>
    </View>
  );
}

export function StatusPill({
  status,
  children,
  color,
}: {
  status: string;
  children: ReactNode;
  color?: string;
}) {
  const dot =
    status === 'online'
      ? Palette.statusOnline
      : status === 'offline'
        ? Palette.statusOffline
        : Palette.yellow;
  return (
    <View style={styles.statusPill}>
      <View style={[styles.statusDot, { backgroundColor: dot }]} />
      <Text style={[styles.statusText, color ? { color } : null]}>{children}</Text>
    </View>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const isCamara = source === 'CAMARA';
  return (
    <View
      style={[
        styles.sourceBadge,
        { backgroundColor: isCamara ? Palette.greenSoft : Palette.sky },
      ]}
    >
      <Text
        style={[
          styles.sourceBadgeText,
          { color: isCamara ? Palette.badgeCamara : Palette.badgeSenado },
        ]}
      >
        {isCamara ? 'Câmara' : 'Senado'}
      </Text>
    </View>
  );
}

export function ThemeTag({ label, ai }: { label: string; ai?: boolean }) {
  return (
    <View style={[styles.themeTag, ai && styles.themeTagAi]}>
      {ai ? <Icon name="sparkle" size={11} color={Palette.badgeCamara} /> : null}
      <Text style={[styles.themeTagText, ai && { color: Palette.badgeCamara }]}>{label}</Text>
    </View>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

const styles = StyleSheet.create({
  eyebrow: {
    marginBottom: 12,
    color: Palette.green,
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  eyebrowLight: {
    color: Palette.eyebrowLight,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: 10,
  },
  buttonSmall: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.78,
    transform: [{ translateY: -1 }],
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  buttonTextSmall: {
    fontSize: 13,
  },
  textLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
  },
  textLinkText: {
    color: Palette.blue,
    fontSize: 14,
    fontWeight: '800',
  },
  card: {
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(158, 175, 181, 0.62)',
    borderRadius: 20,
    backgroundColor: Palette.surface,
    shadowColor: '#09233a',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 17,
    elevation: 2,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    marginVertical: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.redLine,
    borderRadius: 10,
    backgroundColor: Palette.redSoft,
  },
  noticeTitle: {
    color: Palette.redText,
    fontSize: 14,
    fontWeight: '800',
  },
  noticeText: {
    marginTop: 2,
    color: Palette.redText,
    fontSize: 12,
    lineHeight: 17,
  },
  emptyState: {
    minHeight: 190,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 30,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.lineDark,
    borderRadius: 14,
  },
  emptyTitle: {
    color: Palette.navy,
    fontFamily: Fonts.serif,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyText: {
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  loading: {
    minHeight: 110,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: Palette.muted,
    fontSize: 13,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    marginTop: 25,
  },
  pagerText: {
    color: Palette.muted,
    fontSize: 12,
  },
  pagerStrong: {
    color: Palette.navy,
    fontWeight: '700',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    color: Palette.onDarkPill,
    fontSize: 11,
  },
  sourceBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  sourceBadgeText: {
    fontFamily: Fonts.mono,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  themeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: 999,
    backgroundColor: Palette.white,
  },
  themeTagAi: {
    borderStyle: 'dashed',
    borderColor: Palette.green,
    backgroundColor: Palette.greenPale,
  },
  themeTagText: {
    color: Palette.navy,
    fontSize: 11,
    fontWeight: '700',
  },
  fieldLabel: {
    color: Palette.navy,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
});
