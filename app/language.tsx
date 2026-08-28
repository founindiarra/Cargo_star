import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark, TransportGlyphs } from '@/components/cargo/brand';
import { Button } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { LANGUAGES, useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

export default function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { lang, setLang, t } = useI18n();
  const { markLanguageChosen } = useApp();

  const handleContinue = () => {
    markLanguageChosen();
    router.replace('/(auth)/welcome');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + Spacing.huge }]}>
      <View style={styles.halo} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xxl }]}
        showsVerticalScrollIndicator={false}>
        <BrandMark size="lg" onDark />
        <View style={{ marginTop: Spacing.lg }}>
          <TransportGlyphs />
        </View>

        <View style={styles.divider} />

        <Text style={styles.title}>{t('chooseLanguage')}</Text>
        <Text style={styles.subtitle}>{t('chooseLanguageSub')}</Text>

        <View style={{ marginTop: Spacing.xxl }}>
          {LANGUAGES.map((l) => {
            const active = l.code === lang;
            return (
              <Pressable
                key={l.code}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setLang(l.code)}
                style={({ pressed }) => [
                  styles.option,
                  Shadow.sm,
                  {
                    backgroundColor: active ? Palette.white : 'rgba(255,255,255,0.08)',
                    borderColor: active ? Palette.red : 'rgba(255,255,255,0.18)',
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={styles.optionFlag}>{l.flag}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionNative, { color: active ? Palette.navy : Palette.white }]}>
                    {l.native}
                  </Text>
                  <Text style={[styles.optionLabel, { color: active ? Palette.gray500 : Palette.navy300 }]}>
                    {l.label}
                  </Text>
                </View>
                {active ? <Ionicons name="checkmark-circle" size={24} color={Palette.red} /> : null}
              </Pressable>
            );
          })}
        </View>

        <Button
          label={t('continue')}
          onPress={handleContinue}
          variant="accent"
          size="lg"
          iconRight="arrow-forward"
          style={{ marginTop: Spacing.xxl }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.navy },
  halo: {
    position: 'absolute',
    top: -140,
    left: -90,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: Palette.navy600,
    opacity: 0.4,
  },
  content: { paddingHorizontal: Spacing.xl, flexGrow: 1, justifyContent: 'center' },
  divider: {
    height: 3,
    width: 52,
    borderRadius: 2,
    backgroundColor: Palette.red,
    marginVertical: Spacing.xxxl,
  },
  title: { color: Palette.white, fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { color: Palette.navy300, fontSize: FontSize.base, marginTop: Spacing.sm, lineHeight: 22 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 2,
    marginBottom: Spacing.md,
  },
  optionFlag: { fontSize: 28, marginRight: Spacing.lg },
  optionNative: { fontSize: FontSize.md, fontWeight: '800' },
  optionLabel: { fontSize: FontSize.sm, marginTop: 1 },
});
