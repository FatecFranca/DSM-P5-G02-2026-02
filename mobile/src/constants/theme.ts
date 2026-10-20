import '@/global.css';

import { Platform } from 'react-native';

export const Palette = {
  navy: '#102f4d',
  navyDeep: '#09233a',
  navyMid: '#0d2e49',
  navyLight: '#113854',
  blue: '#1f5c8f',
  sky: '#dcecf5',
  green: '#1c8068',
  greenDeep: '#176d59',
  greenSoft: '#dceee7',
  greenPale: '#f1f8f5',
  yellow: '#f2c14f',
  yellowBright: '#ffd36d',
  yellowSoft: '#fff1c7',
  red: '#b84b3f',
  redSoft: '#fae7e3',
  redLine: '#e3aca5',
  redText: '#713229',
  ink: '#172d3e',
  muted: '#607483',
  paper: '#f2f6f4',
  surface: '#ffffff',
  surfaceSoft: '#eaf0ee',
  line: '#d5dee0',
  lineDark: '#9eafb5',
  white: '#ffffff',
  heroFrom: '#09233a',
  heroVia: '#0d2e49',
  heroTo: '#113854',
  heroText: '#c6d3db',
  methodFrom: '#176d59',
  methodText: '#d7eee7',
  eyebrowLight: '#9fd8c6',
  onDarkFaint: '#bdcbd4',
  onDarkLabel: '#9cb0bd',
  onDarkPill: '#aebfca',
  footerLink: '#d9e3e8',
  statusOnline: '#65c6a8',
  statusOffline: '#e87e70',
  badgeCamara: '#15533f',
  badgeSenado: '#174f79',
  themeGold: '#b17b13',
  placeholder: '#8a9aa4',
  track: '#e3e9e8',
} as const;

export const ThemeColors = {
  background: Palette.paper,
  surface: Palette.surface,
  text: Palette.ink,
  textSecondary: Palette.muted,
  primary: Palette.navy,
  accent: Palette.yellow,
  border: Palette.line,
} as const;

export type ThemeColor = keyof typeof ThemeColors;

export const Radius = {
  card: 20,
  hero: 30,
  button: 10,
  input: 9,
  badge: 4,
  pill: 999,
  sheet: 20,
} as const;

export const Fonts = Platform.select({
  ios: { serif: 'Georgia', mono: 'Menlo' },
  android: { serif: 'serif', mono: 'monospace' },
  default: { serif: 'var(--font-serif)', mono: 'var(--font-mono)' },
})!;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 800;
