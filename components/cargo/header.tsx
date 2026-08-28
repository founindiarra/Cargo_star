import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';

/**
 * En-tête bleu marine CARGO STAR.
 *
 * Flèche de retour :
 *  - `back` non renseigné → mode automatique, la flèche apparaît dès qu'il
 *    existe une page précédente dans la pile de navigation ;
 *  - `back={false}` → jamais de flèche (racines de navigation) ;
 *  - `back` + `backHref` → la flèche revient à cette route lorsque la pile
 *    est vide (cas des écrans ouverts directement, par exemple après une
 *    connexion qui a remplacé l'historique).
 */
export function NavyHeader({
  title,
  subtitle,
  back,
  backHref,
  onBack,
  right,
  children,
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  /** Route de repli lorsqu'il n'y a pas de page précédente */
  backHref?: string;
  /** Remplace complètement le comportement de retour */
  onBack?: () => void;
  right?: React.ReactNode;
  children?: React.ReactNode;
  compact?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const canGoBack = router.canGoBack();
  // Mode automatique lorsque `back` n'est pas renseigné
  const showBack = back ?? (canGoBack || !!backHref);

  const goBack = () => {
    if (onBack) return onBack();
    if (canGoBack) return router.back();
    if (backHref) return router.replace(backHref as '/(tabs)');
    router.replace('/(tabs)');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (compact ? Spacing.sm : Spacing.md) }]}>
      {/* Halo décoratif */}
      <View style={styles.halo} pointerEvents="none" />
      <View style={styles.accentLine} pointerEvents="none" />

      <View style={styles.bar}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={goBack}
            hitSlop={10}
            style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="chevron-back" size={22} color={Palette.white} />
          </Pressable>
        ) : null}

        <View style={{ flex: 1, marginLeft: showBack ? Spacing.sm : 0 }}>
          {title ? (
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {right}
      </View>

      {children ? <View style={styles.children}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.navy,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    borderBottomLeftRadius: Radius.xl,
    borderBottomRightRadius: Radius.xl,
    overflow: 'hidden',
    ...Platform.select({
      android: { elevation: 6 },
      ios: {
        shadowColor: Palette.navy900,
        shadowOpacity: 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      default: {},
    }),
  },
  halo: {
    position: 'absolute',
    top: -120,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: Palette.navy600,
    opacity: 0.45,
  },
  accentLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: Palette.red,
  },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  title: { color: Palette.white, fontSize: FontSize.lg, fontWeight: '800', letterSpacing: 0.3 },
  subtitle: { color: Palette.navy300, fontSize: FontSize.sm, marginTop: 2 },
  children: { marginTop: Spacing.lg },
});
