import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/cargo/brand';
import { LanguagePill } from '@/components/cargo/language-switcher';
import { Button } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

const HIGHLIGHTS = [
  { icon: 'search', key: 'trackParcel' },
  { icon: 'notifications', key: 'pushNotifications' },
  { icon: 'globe-outline', key: 'agencies' },
] as const;

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const { continueAsGuest } = useApp();

  /**
   * Le mode invité mène désormais à la recherche par téléphone.
   *
   * Il ouvrait l'application sur un espace vide où il n'y avait rien à
   * voir : un invité n'a pas de colis à lui tant qu'il n'a rien cherché.
   * La session invité est ouverte quand même — c'est elle qui autorise la
   * navigation hors de l'écran d'accueil — mais l'atterrissage est
   * l'endroit où l'on entre son numéro, c'est-à-dire la seule chose qu'un
   * invité soit venu faire.
   */
  const goGuest = () => {
    continueAsGuest();
    router.push('/mes-colis');
  };

  return (
    <View style={styles.root}>
      <View style={styles.halo} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <BrandMark onDark />
          <LanguagePill onDark />
        </View>

        <View style={styles.hero}>
          <View style={styles.badge}>
            <Ionicons name="boat" size={13} color={Palette.white} />
            <Text style={styles.badgeText}>Chine · Turquie → Afrique de l’Ouest</Text>
          </View>
          <Text style={styles.title}>{t('welcome')}</Text>
          <Text style={styles.subtitle}>{t('welcomeSub')}</Text>

          <View style={styles.highlights}>
            {HIGHLIGHTS.map((h) => (
              <View key={h.key} style={styles.highlight}>
                <View style={styles.highlightIcon}>
                  <Ionicons name={h.icon} size={16} color={Palette.red} />
                </View>
                <Text style={styles.highlightLabel} numberOfLines={2}>
                  {t(h.key)}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            label={t('signIn')}
            variant="accent"
            size="lg"
            onPress={() => router.push('/(auth)/login')}
          />
          <Button
            label={t('signUp')}
            size="lg"
            onPress={() => router.push('/(auth)/register')}
            style={{ marginTop: Spacing.md, backgroundColor: 'rgba(255,255,255,0.14)' }}
          />

          <View style={styles.separatorRow}>
            <View style={styles.separator} />
            <Text style={styles.separatorText}>—</Text>
            <View style={styles.separator} />
          </View>

          <Button
            label={t('guestMode')}
            variant="outline"
            size="lg"
            icon="search-outline"
            labelColor={Palette.white}
            onPress={goGuest}
            style={{ borderColor: 'rgba(255,255,255,0.45)' }}
          />
          <Text style={styles.notice}>{t('guestNotice')}</Text>

          {/* Accès au dashboard agent — réservé au personnel CARGO STAR */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(auth)/agent')}
            style={({ pressed }) => [styles.staffLink, { opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="shield-checkmark-outline" size={15} color={Palette.navy300} />
            <Text style={styles.staffText}>{t('staffEntry')}</Text>
            <Ionicons name="chevron-forward" size={14} color={Palette.navy300} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.navy },
  halo: {
    position: 'absolute',
    top: -100,
    right: -110,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: Palette.navy600,
    opacity: 0.42,
  },
  content: { paddingHorizontal: Spacing.xl, flexGrow: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  hero: { flex: 1, justifyContent: 'center', paddingVertical: Spacing.xxl },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(220,38,38,0.9)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  badgeText: { color: Palette.white, fontSize: FontSize.xs, fontWeight: '700', marginLeft: 5 },
  title: { color: Palette.white, fontSize: FontSize.xxxl, fontWeight: '800', marginTop: Spacing.lg },
  subtitle: { color: Palette.navy300, fontSize: FontSize.md, lineHeight: 25, marginTop: Spacing.sm },

  highlights: { flexDirection: 'row', marginTop: Spacing.xxxl },
  highlight: { flex: 1, alignItems: 'center', paddingHorizontal: Spacing.xs },
  highlightIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  highlightLabel: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    textAlign: 'center',
    fontWeight: '600',
  },

  actions: { marginTop: Spacing.xl },
  separatorRow: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.xl },
  separator: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)' },
  separatorText: { color: Palette.navy300, marginHorizontal: Spacing.md, fontSize: FontSize.xs },
  notice: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
  staffLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  staffText: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginHorizontal: 6,
    letterSpacing: 0.4,
  },
});
