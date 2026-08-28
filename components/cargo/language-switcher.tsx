import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, useI18n } from '@/i18n';

/** Pastille compacte affichant la langue courante et ouvrant le sélecteur */
export function LanguagePill({ onDark = false }: { onDark?: boolean }) {
  const c = useTheme();
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === lang)!;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('language')}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : c.primarySoft,
            opacity: pressed ? 0.8 : 1,
          },
        ]}>
        <Text style={styles.flag}>{current.flag}</Text>
        <Text style={[styles.pillLabel, { color: onDark ? Palette.white : c.primary }]}>
          {current.code.toUpperCase()}
        </Text>
        <Ionicons name="chevron-down" size={13} color={onDark ? Palette.white : c.primary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, Shadow.lg, { backgroundColor: c.surface }]} onPress={() => {}}>
            <View style={[styles.grabber, { backgroundColor: c.border }]} />
            <Text style={[styles.sheetTitle, { color: c.text }]}>{t('chooseLanguage')}</Text>
            {LANGUAGES.map((l) => {
              const active = l.code === lang;
              return (
                <Pressable
                  key={l.code}
                  onPress={() => {
                    setLang(l.code);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: active ? c.primarySoft : 'transparent',
                      borderColor: active ? c.primary : c.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}>
                  <Text style={styles.optionFlag}>{l.flag}</Text>
                  <Text style={[styles.optionLabel, { color: c.text }]}>{l.native}</Text>
                  {active ? <Ionicons name="checkmark-circle" size={20} color={c.accent} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  flag: { fontSize: 14, marginRight: 5 },
  pillLabel: { fontSize: FontSize.xs, fontWeight: '800', marginRight: 3, letterSpacing: 0.5 },

  backdrop: { flex: 1, backgroundColor: 'rgba(10,18,48,0.55)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.xl,
    paddingBottom: Spacing.huge,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: FontSize.md, fontWeight: '800', marginBottom: Spacing.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    marginBottom: Spacing.sm,
  },
  optionFlag: { fontSize: 22, marginRight: Spacing.md },
  optionLabel: { flex: 1, fontSize: FontSize.base, fontWeight: '700' },
});
