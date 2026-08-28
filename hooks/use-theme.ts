import { useColorScheme } from 'react-native';

import { Colors, type ThemeColors } from '@/constants/theme';

/** Palette CARGO STAR résolue selon le thème clair / sombre du système. */
export function useTheme(): ThemeColors & { scheme: 'light' | 'dark'; isDark: boolean } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { ...Colors[scheme], scheme, isDark: scheme === 'dark' };
}
