import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  autoFocus = false,
  onDark = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  onSubmit: () => void;
  autoFocus?: boolean;
  onDark?: boolean;
}) {
  const c = useTheme();
  const { t } = useI18n();

  return (
    <View
      style={[
        styles.wrapper,
        Shadow.md,
        { backgroundColor: onDark ? Palette.white : c.surface, borderColor: onDark ? 'transparent' : c.border },
      ]}>
      <Ionicons name="search" size={19} color={Palette.gray400} style={{ marginLeft: Spacing.md }} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        autoFocus={autoFocus}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="search"
        placeholder={t('searchPlaceholder')}
        placeholderTextColor={Palette.gray400}
        style={[styles.input, { color: Palette.gray900 }]}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} style={{ paddingHorizontal: Spacing.sm }}>
          <Ionicons name="close-circle" size={18} color={Palette.gray400} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onSubmit}
        style={({ pressed }) => [styles.submit, { backgroundColor: Palette.red, opacity: pressed ? 0.85 : 1 }]}>
        <Ionicons name="arrow-forward" size={19} color={Palette.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: FontSize.base,
    fontWeight: '600',
    letterSpacing: 0.4,
    paddingHorizontal: Spacing.md,
  },
  submit: {
    width: 46,
    height: 46,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },
});
