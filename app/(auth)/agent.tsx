import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StarLogo } from '@/components/cargo/brand';
import { Button } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

/**
 * Connexion rapide du personnel par code à 6 chiffres — pensée pour une
 * saisie à une main en entrepôt. Le code est vérifié par l'API, qui ouvre
 * la même session que l'écran de connexion commun.
 */
export default function AgentCodeLoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { signInWithCode } = useApp();

  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tryCode = async (value: string) => {
    setChecking(true);
    const result = await signInWithCode(value);
    setChecking(false);

    if (result.ok) {
      setCode('');
      router.replace(result.home as '/agent');
      return;
    }

    setError(
      result.reason === 'offline'
        ? t('serverUnreachable')
        : result.reason === 'credentials'
          ? t('agentWrongCode')
          : result.message,
    );
    setTimeout(() => setCode(''), 400);
  };

  const press = (key: string) => {
    if (checking) return;
    setError(null);
    if (key === '⌫') {
      setCode((v) => v.slice(0, -1));
      return;
    }
    if (!key || code.length >= 6) return;
    const next = code + key;
    setCode(next);
    if (next.length === 6) void tryCode(next);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + Spacing.lg }]}>
      <View style={styles.halo} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xxl }]}
        showsVerticalScrollIndicator={false}>
        {/* Flèche de retour, cohérente avec le reste de l'application */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
          hitSlop={10}
          style={({ pressed }) => [styles.back, { opacity: pressed ? 0.7 : 1 }]}>
          <Ionicons name="chevron-back" size={22} color={Palette.white} />
        </Pressable>

        <View style={styles.head}>
          <StarLogo size={52} background="rgba(255,255,255,0.12)" />
          <Text style={styles.title}>{t('agentLogin')}</Text>
          <Text style={styles.subtitle}>{t('agentLoginSub')}</Text>
        </View>

        <View style={styles.dots}>
          {Array.from({ length: 6 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: error
                    ? Palette.red
                    : i < code.length
                      ? Palette.white
                      : 'rgba(255,255,255,0.18)',
                  opacity: checking ? 0.5 : 1,
                },
              ]}
            />
          ))}
        </View>
        <Text style={[styles.error, { opacity: error ? 1 : 0 }]}>{error ?? ' '}</Text>

        <View style={styles.pad}>
          {KEYS.map((key, i) => (
            <Pressable
              key={`${key}-${i}`}
              disabled={!key || checking}
              onPress={() => press(key)}
              style={({ pressed }) => [
                styles.key,
                {
                  backgroundColor: key ? 'rgba(255,255,255,0.1)' : 'transparent',
                  opacity: pressed || checking ? 0.6 : 1,
                },
              ]}>
              <Text style={styles.keyText}>{key}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.notice}>{t('agentCodeNotice')}</Text>

        <Button
          label={t('back')}
          variant="ghost"
          labelColor={Palette.navy300}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
          style={{ marginTop: Spacing.lg }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.navy900 },
  halo: {
    position: 'absolute',
    top: -120,
    right: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: Palette.navy,
    opacity: 0.5,
  },
  content: { paddingHorizontal: Spacing.xl },
  back: {
    alignSelf: 'flex-start',
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  head: { alignItems: 'center', marginTop: Spacing.lg },
  title: { color: Palette.white, fontSize: FontSize.xl, fontWeight: '800', marginTop: Spacing.lg },
  subtitle: { color: Palette.navy300, fontSize: FontSize.sm, marginTop: Spacing.xs, textAlign: 'center' },

  dots: { flexDirection: 'row', justifyContent: 'center', marginTop: Spacing.xxl },
  dot: { width: 13, height: 13, borderRadius: 7, marginHorizontal: 7 },
  error: { color: Palette.red300, fontSize: FontSize.xs, textAlign: 'center', marginTop: Spacing.md },

  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: Spacing.lg },
  key: {
    width: '30%',
    aspectRatio: 1.9,
    maxHeight: 62,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    margin: '1.5%',
  },
  keyText: { color: Palette.white, fontSize: FontSize.xl, fontWeight: '700' },

  notice: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    textAlign: 'center',
    marginTop: Spacing.xxl,
    lineHeight: 18,
  },
});
