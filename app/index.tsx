import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StarLogo } from '@/components/cargo/brand';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

/** Durée de l'écran de lancement avant l'aiguillage */
const LAUNCH_MS = 1900;

/**
 * Première page de l'application : écran de lancement CARGO STAR.
 *
 * Il s'affiche le temps de l'initialisation, puis aiguille selon l'état :
 * langue non choisie → sélection de la langue ; session absente → accueil ;
 * sinon l'espace correspondant au rôle (client ou dashboard agent), calculé
 * par `homeRoute` dans le store.
 */
export default function LaunchScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { languageChosen, session, homeRoute, authReady } = useApp();

  const [ready, setReady] = useState(false);

  const logo = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(logo, {
        toValue: 1,
        duration: 620,
        easing: Easing.out(Easing.back(1.4)),
        useNativeDriver: true,
      }),
      Animated.timing(text, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(bar, {
      toValue: 1,
      duration: LAUNCH_MS - 250,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(() => setReady(true), LAUNCH_MS);
    return () => clearTimeout(timer);
  }, [logo, text, bar]);

  // `authReady` : on attend que la session conservée ait été vérifiée auprès
  // du serveur, sinon un utilisateur déjà connecté verrait passer l'écran
  // d'accueil avant d'être redirigé vers son espace.
  if (ready && authReady) {
    if (!languageChosen) return <Redirect href="/language" />;
    if (session.kind === 'none') return <Redirect href="/(auth)/welcome" />;
    return <Redirect href={homeRoute as '/(tabs)'} />;
  }

  return (
    <View style={styles.root}>
      <View style={styles.haloTop} pointerEvents="none" />
      <View style={styles.haloBottom} pointerEvents="none" />

      <View style={styles.center}>
        <Animated.View
          style={{
            opacity: logo,
            transform: [
              { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            ],
          }}>
          <StarLogo size={92} background="rgba(255,255,255,0.12)" />
        </Animated.View>

        <Animated.View
          style={{
            opacity: text,
            transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
            alignItems: 'center',
          }}>
          <Text style={styles.wordmark}>{t('brandName')}</Text>
          <View style={styles.rule} />
          <Text style={styles.tagline}>{t('brandTagline')}</Text>

          <View style={styles.glyphs}>
            {(['bus', 'boat', 'airplane'] as const).map((name, i) => (
              <View key={name} style={[styles.glyph, i > 0 && { marginLeft: Spacing.sm }]}>
                <Ionicons name={name} size={16} color={Palette.red300} />
              </View>
            ))}
          </View>
        </Animated.View>
      </View>

      {/* Barre de progression */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.xxl }]}>
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.fill,
              { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['4%', '100%'] }) },
            ]}
          />
        </View>
        <Text style={styles.corridor}>Chine · Turquie → Afrique de l’Ouest</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.navy900 },
  haloTop: {
    position: 'absolute',
    top: -140,
    right: -110,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: Palette.navy,
    opacity: 0.55,
  },
  haloBottom: {
    position: 'absolute',
    bottom: -160,
    left: -120,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: Palette.navy600,
    opacity: 0.3,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  wordmark: {
    color: Palette.white,
    fontSize: FontSize.xxxl,
    fontWeight: '800',
    letterSpacing: 4,
    marginTop: Spacing.xxl,
  },
  rule: {
    width: 56,
    height: 3,
    borderRadius: 2,
    backgroundColor: Palette.red,
    marginVertical: Spacing.lg,
  },
  tagline: {
    color: Palette.navy300,
    fontSize: FontSize.sm,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  glyphs: { flexDirection: 'row', marginTop: Spacing.xxl },
  glyph: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footer: { paddingHorizontal: Spacing.huge, alignItems: 'center' },
  track: {
    height: 3,
    width: '100%',
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 2, backgroundColor: Palette.red },
  corridor: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    marginTop: Spacing.lg,
    letterSpacing: 0.5,
  },
});
