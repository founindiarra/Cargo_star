import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { COUNTRIES, PINNED_COUNTRIES, countryByCode, searchCountries, type Country } from '@/data/countries';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Sélecteur de pays — drapeau, nom et indicatif téléphonique.
 *
 * Il reprend l'habillage de `TextField` (même étiquette, même hauteur, même
 * rayon) pour se poser dans un formulaire sans détonner : de l'extérieur,
 * c'est un champ de plus.
 *
 * La liste s'ouvre sur les pays du corridor CARGO STAR — Afrique de l'Ouest,
 * Chine, Turquie — puis le reste du monde par ordre alphabétique. La
 * recherche accepte le nom dans les trois langues, le code ISO ou
 * l'indicatif : taper « 225 » suffit à trouver la Côte d'Ivoire.
 */
export function CountryPicker({
  label,
  value,
  onChange,
  placeholder,
  error,
  containerStyle,
}: {
  label: string;
  /** Code ISO 3166-1 alpha-2, ou null tant que rien n'est choisi */
  value: string | null;
  onChange: (country: Country) => void;
  placeholder?: string;
  error?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const { t, lang } = useI18n();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = countryByCode(value);

  const results = useMemo(() => searchCountries(query), [query]);

  /**
   * Les pays épinglés ne forment une section à part que sur la liste
   * complète : dès qu'on cherche, un ordre imposé gênerait plus qu'il
   * n'aiderait.
   */
  const sections = useMemo(() => {
    if (query.trim()) return [{ titre: null as string | null, pays: results }];

    const epingles = PINNED_COUNTRIES.map((code) => countryByCode(code)).filter(
      (p): p is Country => Boolean(p),
    );
    const autres = COUNTRIES.filter((p) => !PINNED_COUNTRIES.includes(p.code));

    return [
      { titre: t('countryFrequent'), pays: epingles },
      { titre: t('countryAll'), pays: autres },
    ];
  }, [query, results, t]);

  // FlatList ne connaît qu'une liste plate : on y intercale les titres.
  const lignes = useMemo(
    () =>
      sections.flatMap((s) => [
        ...(s.titre ? [{ kind: 'titre' as const, key: s.titre, titre: s.titre }] : []),
        ...s.pays.map((p) => ({ kind: 'pays' as const, key: p.code, pays: p })),
      ]),
    [sections],
  );

  const fermer = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View style={[{ marginBottom: Spacing.lg }, containerStyle]}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected ? selected.name[lang] : '' }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.box,
          {
            backgroundColor: c.surface,
            borderColor: error ? c.accent : c.border,
            borderWidth: error ? 1.5 : StyleSheet.hairlineWidth,
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        {selected ? (
          <>
            <Text style={styles.flag}>{selected.flag}</Text>
            <Text style={[styles.value, { color: c.text }]} numberOfLines={1}>
              {selected.name[lang]}
            </Text>
            <Text style={[styles.dial, { color: c.textMuted }]}>{selected.dial}</Text>
          </>
        ) : (
          <>
            <Ionicons name="earth-outline" size={18} color={c.textMuted} style={{ marginRight: Spacing.sm }} />
            <Text style={[styles.value, { color: c.textMuted }]} numberOfLines={1}>
              {placeholder ?? t('countryPlaceholder')}
            </Text>
          </>
        )}
        <Ionicons name="chevron-down" size={16} color={c.textMuted} style={{ marginLeft: Spacing.sm }} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={fermer}>
        <Pressable style={styles.backdrop} onPress={fermer}>
          <Pressable style={[styles.sheet, Shadow.lg, { backgroundColor: c.surface }]} onPress={() => {}}>
            <View style={[styles.grabber, { backgroundColor: c.border }]} />
            <Text style={[styles.sheetTitle, { color: c.text }]}>{t('countryChoose')}</Text>

            <View style={[styles.searchBox, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Ionicons name="search" size={16} color={c.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('countrySearch')}
                placeholderTextColor={c.textMuted}
                autoCorrect={false}
                autoCapitalize="none"
                style={[styles.searchInput, { color: c.text }]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={10}>
                  <Ionicons name="close-circle" size={16} color={c.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <FlatList
              data={lignes}
              keyExtractor={(item) => `${item.kind}-${item.key}`}
              keyboardShouldPersistTaps="handled"
              // Deux cent quarante-cinq lignes : on n'en monte que ce qui
              // se voit.
              initialNumToRender={14}
              windowSize={8}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: c.textMuted }]}>{t('noResults')}</Text>
              }
              renderItem={({ item }) => {
                if (item.kind === 'titre') {
                  return (
                    <Text style={[styles.groupTitle, { color: c.textMuted }]}>{item.titre}</Text>
                  );
                }

                const pays = item.pays;
                const actif = pays.code === value;

                return (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onChange(pays);
                      fermer();
                    }}
                    style={({ pressed }) => [
                      styles.row,
                      {
                        backgroundColor: actif ? c.primarySoft : pressed ? c.surfaceAlt : 'transparent',
                      },
                    ]}>
                    <Text style={styles.flag}>{pays.flag}</Text>
                    <Text style={[styles.rowName, { color: c.text }]} numberOfLines={1}>
                      {pays.name[lang]}
                    </Text>
                    <Text style={[styles.dial, { color: c.textMuted }]}>{pays.dial}</Text>
                    {actif ? (
                      <Ionicons name="checkmark" size={16} color={c.primary} style={{ marginLeft: Spacing.sm }} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
  },
  flag: { fontSize: 20, marginRight: Spacing.sm },
  value: { flex: 1, fontSize: FontSize.base, fontWeight: '500' },
  dial: { fontSize: FontSize.sm, fontWeight: '700', fontVariant: ['tabular-nums'] },

  backdrop: { flex: 1, backgroundColor: 'rgba(3,10,28,0.45)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    paddingTop: Spacing.md,
    // Une liste de pays a besoin de place, mais pas de tout l'écran :
    // le fond reste visible, donc le geste pour fermer reste évident.
    maxHeight: '82%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetTitle: {
    fontSize: FontSize.md,
    fontWeight: '800',
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  searchInput: { flex: 1, marginHorizontal: Spacing.sm, fontSize: FontSize.base },
  groupTitle: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  rowName: { flex: 1, fontSize: FontSize.base, fontWeight: '500' },
  empty: { textAlign: 'center', paddingVertical: Spacing.xxl, fontSize: FontSize.sm },
});
