import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

/**
 * Cloche de notifications, avec son compteur de non-lus.
 *
 * Elle remplace l'onglet « Notifications » de la barre du bas : l'écran n'a
 * pas bougé, seul son point d'entrée change. La cloche se place à droite du
 * sélecteur de langue, dans les en-têtes d'Accueil et de Mon compte.
 *
 * La pastille est plafonnée à « 9+ » : au-delà, le chiffre exact n'apprend
 * plus rien et déforme la cloche.
 */
export function NotificationBell({ onDark = false }: { onDark?: boolean }) {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { unreadCount } = useApp();

  const teinte = onDark ? Palette.white : c.primary;
  const badge = unreadCount > 9 ? '9+' : String(unreadCount);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0 ? `${t('notifications')} · ${unreadCount}` : t('notifications')
      }
      onPress={() => router.push('/(tabs)/notifications')}
      // La cible tactile dépasse le dessin : une cloche de 18 px se rate.
      hitSlop={10}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : c.primarySoft,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <Ionicons name="notifications-outline" size={17} color={teinte} />

      {unreadCount > 0 ? (
        <View style={[styles.badge, { borderColor: onDark ? Palette.navy : c.surface }]}>
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 34,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    // La cloche se pose à droite du sélecteur de langue.
    marginLeft: Spacing.sm,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Palette.red,
    alignItems: 'center',
    justifyContent: 'center',
    // Le liseré détache la pastille de la cloche quel que soit le fond.
    borderWidth: 1.5,
  },
  badgeText: {
    color: Palette.white,
    // Plus petit que l'échelle du produit : une pastille de 17 px n'a pas
    // la place d'un corps de 11.
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 12,
  },
});
