import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { Colors, Palette } from '@/constants/theme';
import { I18nProvider } from '@/i18n';
import { AppProvider } from '@/store/app-store';

export const unstable_settings = {
  anchor: '(tabs)',
};

const CargoLight = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Palette.navy,
    background: Colors.light.background,
    card: Colors.light.surface,
    text: Colors.light.text,
    border: Colors.light.border,
    notification: Palette.red,
  },
};

const CargoDark = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.primary,
    background: Colors.dark.background,
    card: Colors.dark.surface,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Palette.red,
  },
};

export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <I18nProvider>
        <AppProvider>
          <ThemeProvider value={scheme === 'dark' ? CargoDark : CargoLight}>
            <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="language" options={{ animation: 'fade' }} />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="results" />
              {/* Suivi par téléphone, sans compte — accessible depuis l’accueil */}
              <Stack.Screen name="mes-colis" />
              <Stack.Screen name="parcel/[id]" />
              {/* Le client complète le descriptif de son colis */}
              <Stack.Screen name="parcel/completer" />
              {/* Réclamations : la file du client et le dépôt */}
              <Stack.Screen name="reclamations/index" />
              <Stack.Screen name="reclamations/nouvelle" />
              <Stack.Screen name="shipment/[id]" />
              <Stack.Screen name="agencies/index" />
              <Stack.Screen name="agencies/[id]" />
              <Stack.Screen name="about" />
              <Stack.Screen name="support" />
              {/* Dashboard agent intégré — zone protégée par le rôle (voir app/agent/_layout) */}
              <Stack.Screen name="agent" options={{ animation: 'slide_from_bottom' }} />
            </Stack>
            <StatusBar style="light" />
          </ThemeProvider>
        </AppProvider>
      </I18nProvider>
    </GestureHandlerRootView>
  );
}
