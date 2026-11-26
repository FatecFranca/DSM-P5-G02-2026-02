import { Palette } from '@/constants/theme';

export const THEME_COLORS = [Palette.green, Palette.blue, '#b17b13', Palette.red];

export function themeColorFor(index: number): string {
  return THEME_COLORS[index % THEME_COLORS.length] || Palette.green;
}
