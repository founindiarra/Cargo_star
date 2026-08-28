import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';

import { FontSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Barre d'onglets de l'espace client.
 *
 * « Notifications » n'y figure plus : l'écran existe toujours, mais on y
 * accède par la cloche des en-têtes d'Accueil et de Mon compte, où le
 * compteur de non-lus est visible sans occuper un onglet entier. La place
 * libérée revient à « Assistance », qu'on cherche justement au moment où
 * quelque chose ne va pas.
 */
export default function TabsLayout() {
  const c = useTheme();
  const { t } = useI18n();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.tabIconDefault,
        tabBarLabelStyle: { fontSize: FontSize.xs, fontWeight: '700' },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.border,
          height: Platform.OS === 'ios' ? 86 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('home'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t('history'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'time' : 'time-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="assistance"
        options={{
          title: t('support'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'headset' : 'headset-outline'} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t('account'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={22} color={color} />
          ),
        }}
      />
      {/*
        Écrans accessibles mais absents de la barre.

        « notifications » garde sa route — la cloche des en-têtes y mène, et
        toute navigation existante vers elle continue de fonctionner.
      */}
      <Tabs.Screen name="notifications" options={{ href: null }} />
      {/* Écran issu du gabarit Expo */}
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}
