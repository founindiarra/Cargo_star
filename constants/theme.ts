/**
 * CARGO STAR — Charte graphique
 * Bleu Marine Profond #1E3A8A (structure / stabilité)
 * Rouge Dynamique  #DC2626 (actions / accents / alertes)
 */

import { Platform } from 'react-native';

export const Palette = {
  navy900: '#0F1F4B',
  navy800: '#152C67',
  navy: '#1E3A8A',
  navy600: '#2B4CA8',
  navy300: '#93A7DA',
  navy100: '#E4E9F7',
  navy50: '#F2F5FC',

  red: '#DC2626',
  red700: '#B91C1C',
  red300: '#F5A3A3',
  red100: '#FDE7E7',

  white: '#FFFFFF',
  black: '#000000',

  gray900: '#111827',
  gray800: '#1F2937',
  gray700: '#374151',
  gray600: '#4B5563',
  gray500: '#6B7280',
  gray400: '#9CA3AF',
  gray300: '#D1D5DB',
  gray200: '#E5E7EB',
  gray100: '#F3F4F6',
  gray50: '#F9FAFB',

  green: '#16A34A',
  green100: '#DCFCE7',
  amber: '#D97706',
  amber100: '#FEF3C7',
  cyan: '#0891B2',
  cyan100: '#CFFAFE',
  violet: '#7C3AED',
  violet100: '#EDE9FE',
} as const;

export type ThemeColors = {
  text: string;
  textMuted: string;
  textInverse: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  tint: string;
  icon: string;
  tabIconDefault: string;
  tabIconSelected: string;
};

export const Colors: { light: ThemeColors; dark: ThemeColors } = {
  light: {
    text: Palette.gray900,
    textMuted: Palette.gray500,
    textInverse: Palette.white,
    background: Palette.gray50,
    surface: Palette.white,
    surfaceAlt: Palette.navy50,
    border: Palette.gray200,
    borderStrong: Palette.gray300,
    primary: Palette.navy,
    primaryDark: Palette.navy900,
    primarySoft: Palette.navy100,
    accent: Palette.red,
    accentSoft: Palette.red100,
    tint: Palette.navy,
    icon: Palette.gray500,
    tabIconDefault: Palette.gray400,
    tabIconSelected: Palette.navy,
  },
  dark: {
    text: '#F5F7FB',
    textMuted: '#A3ADC2',
    textInverse: Palette.white,
    background: '#0A1230',
    surface: '#121C42',
    surfaceAlt: '#18234F',
    border: '#243063',
    borderStrong: '#33418020',
    primary: '#3B5BC4',
    primaryDark: Palette.navy900,
    primarySoft: '#1B2A5E',
    accent: '#EF4444',
    accentSoft: '#43181C',
    tint: Palette.white,
    icon: '#A3ADC2',
    tabIconDefault: '#6C79A0',
    tabIconSelected: Palette.white,
  },
};

export type ColorScheme = keyof typeof Colors;

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

/** Typographie haute lisibilité — support bilingue Fr / 中文 */
export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  android: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
})!;

export const FontSize = {
  xs: 11,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 30,
  xxxl: 36,
} as const;

export const Shadow = {
  sm: Platform.select({
    ios: {
      shadowColor: Palette.navy900,
      shadowOpacity: 0.08,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    android: { elevation: 2 },
    default: {},
  })!,
  md: Platform.select({
    ios: {
      shadowColor: Palette.navy900,
      shadowOpacity: 0.12,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 5 },
    default: {},
  })!,
  lg: Platform.select({
    ios: {
      shadowColor: Palette.navy900,
      shadowOpacity: 0.18,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    android: { elevation: 10 },
    default: {},
  })!,
} as const;
