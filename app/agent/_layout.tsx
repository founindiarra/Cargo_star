import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';

import { FontSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

/**
 * Dashboard agent intégré à l'application mobile.
 *
 * Zone protégée : seule une session `staff` y accède. Toute autre session est
 * renvoyée vers la connexion — c'est le seul garde, il n'y a pas de condition
 * d'affichage dupliquée ailleurs.
 */
export default function AgentLayout() {
  const c = useTheme();
  const { t } = useI18n();
  const { staff } = useApp();

  if (!staff) return <Redirect href="/(auth)/agent" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.tabIconDefault,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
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
          title: t('dashboard'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="table"
        options={{
          title: t('packingBoard'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid-sharp' : 'list-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: t('dashScan'),
          tabBarIcon: ({ color }) => <Ionicons name="qr-code" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="parcels"
        options={{
          title: t('dashParcels'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'cube' : 'cube-outline'} size={21} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('moreTab'),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal'} size={21} color={color} />
          ),
        }}
      />

      {/* Écrans atteints depuis les onglets — masqués de la barre */}
      <Tabs.Screen name="parcel/[id]" options={{ href: null }} />
      <Tabs.Screen name="new" options={{ href: null }} />
      <Tabs.Screen name="batch" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
      <Tabs.Screen name="users" options={{ href: null }} />
      <Tabs.Screen name="armateurs" options={{ href: null }} />
      <Tabs.Screen name="payments" options={{ href: null }} />
      <Tabs.Screen name="login" options={{ href: null }} />
    </Tabs>
  );
}
