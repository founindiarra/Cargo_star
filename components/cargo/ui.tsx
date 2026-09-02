import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/* ------------------------------------------------------------------ */
/*  Card                                                               */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  style,
  padded = true,
  elevated = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  elevated?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: Radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
        },
        padded && { padding: Spacing.lg },
        elevated && Shadow.sm,
        style,
      ]}>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  SectionTitle                                                       */
/* ------------------------------------------------------------------ */

export function SectionTitle({
  title,
  action,
  onAction,
  icon,
  glyph,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  glyph?: React.ReactNode;
}) {
  const c = useTheme();
  return (
    <View style={styles.sectionRow}>
      <View style={styles.sectionLeft}>
        <View style={[styles.sectionBar, { backgroundColor: c.accent }]} />
        {glyph ? <View style={{ marginRight: Spacing.xs }}>{glyph}</View> : null}
        {!glyph && icon ? (
          <Ionicons name={icon} size={16} color={c.primary} style={{ marginRight: Spacing.xs }} />
        ) : null}
        <Text style={[styles.sectionTitle, { color: c.text }]}>{title}</Text>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={[styles.sectionAction, { color: c.accent }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Button                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'accent' | 'outline' | 'ghost';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  full = true,
  size = 'md',
  style,
  labelColor,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Force la couleur du texte / des icônes (utile sur fond bleu marine) */
  labelColor?: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  iconRight?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const height = size === 'lg' ? 56 : size === 'md' ? 50 : 40;

  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: c.primary, fg: Palette.white, border: 'transparent' },
    accent: { bg: c.accent, fg: Palette.white, border: 'transparent' },
    outline: { bg: 'transparent', fg: c.primary, border: c.primary },
    ghost: { bg: 'transparent', fg: c.textMuted, border: 'transparent' },
  };
  const base = palette[variant];
  const p = labelColor ? { ...base, fg: labelColor } : base;
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={isDisabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: p.bg,
          borderColor: p.border,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: full ? 'stretch' : 'flex-start',
          paddingHorizontal: full ? Spacing.lg : Spacing.xl,
        },
        variant !== 'ghost' && variant !== 'outline' && Shadow.sm,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={p.fg} style={{ marginRight: Spacing.sm }} /> : null}
          <Text
            style={[
              styles.buttonLabel,
              { color: p.fg, fontSize: size === 'sm' ? FontSize.sm : FontSize.base },
            ]}>
            {label}
          </Text>
          {iconRight ? (
            <Ionicons name={iconRight} size={18} color={p.fg} style={{ marginLeft: Spacing.sm }} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/*  Badge                                                              */
/* ------------------------------------------------------------------ */

export function Badge({
  label,
  fg,
  bg,
  icon,
  style,
}: {
  label: string;
  fg: string;
  bg: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={fg} style={{ marginRight: 4 }} /> : null}
      <Text style={[styles.badgeLabel, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Field (ligne label / valeur)                                       */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  value,
  icon,
  mono = false,
  style,
}: {
  label: string;
  value: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  mono?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <View style={[styles.field, style]}>
      <View style={styles.fieldLabelRow}>
        {icon ? (
          <Ionicons name={icon} size={14} color={c.textMuted} style={{ marginRight: 6 }} />
        ) : null}
        <Text style={[styles.fieldLabel, { color: c.textMuted }]}>{label}</Text>
      </View>
      <Text
        style={[
          styles.fieldValue,
          { color: c.text },
          mono && { letterSpacing: 0.5, fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] },
        ]}>
        {value}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Divider / EmptyState                                               */
/* ------------------------------------------------------------------ */

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View
      style={[{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginVertical: Spacing.md }, style]}
    />
  );
}

export function EmptyState({
  icon = 'file-tray-outline',
  title,
  subtitle,
  action,
  onAction,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={30} color={c.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: c.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySubtitle, { color: c.textMuted }]}>{subtitle}</Text>
      ) : null}
      {action ? (
        <Button label={action} onPress={onAction} variant="outline" full={false} size="sm" style={{ marginTop: Spacing.lg }} />
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  sectionBar: { width: 3, height: 16, borderRadius: 2, marginRight: Spacing.sm },
  sectionTitle: { fontSize: FontSize.md, fontWeight: '700' },
  sectionAction: { fontSize: FontSize.sm, fontWeight: '600' },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
  buttonLabel: { fontWeight: '700', letterSpacing: 0.2 },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  badgeLabel: { fontSize: FontSize.xs, fontWeight: '700', letterSpacing: 0.3 },

  field: { flex: 1, minWidth: 130, marginBottom: Spacing.lg },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  fieldLabel: { fontSize: FontSize.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldValue: { fontSize: FontSize.base, fontWeight: '600' },

  empty: { alignItems: 'center', paddingVertical: Spacing.huge, paddingHorizontal: Spacing.xl },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: { fontSize: FontSize.md, fontWeight: '700', textAlign: 'center' },
  emptySubtitle: { fontSize: FontSize.sm, textAlign: 'center', marginTop: Spacing.xs, lineHeight: 20 },
});
