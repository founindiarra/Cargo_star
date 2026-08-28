import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ModeBadge, StatusBadge, StatusProgressBar } from '@/components/cargo/status-badge';
import { FontSize, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCbm, formatDate } from '@/lib/format';
import type { Shipment } from '@/types/shipment';

export function ShipmentCard({
  shipment,
  onPress,
  compact = false,
}: {
  shipment: Shipment;
  onPress?: () => void;
  compact?: boolean;
}) {
  const c = useTheme();
  const { t, L, lang } = useI18n();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        Shadow.sm,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}>
      {/* Bandeau supérieur */}
      <View style={styles.topRow}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.bl, { color: c.text }]} numberOfLines={1}>
            {shipment.billOfLading}
          </Text>
          <Text style={[styles.container, { color: c.textMuted }]} numberOfLines={1}>
            {shipment.containerNumber}
          </Text>
        </View>
        <View style={styles.topRight}>
          {shipment.subscribed ? (
            <Ionicons name="notifications" size={14} color={c.accent} style={{ marginRight: Spacing.sm }} />
          ) : null}
          <StatusBadge status={shipment.status} />
        </View>
      </View>

      {/* Trajet */}
      <View style={styles.route}>
        <View style={styles.routeEnd}>
          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('from')}</Text>
          <Text style={[styles.routeCity, { color: c.text }]} numberOfLines={1}>
            {L(shipment.origin)}
          </Text>
        </View>
        <View style={styles.routeMiddle}>
          <View style={[styles.dot, { backgroundColor: c.primary }]} />
          <View style={[styles.line, { backgroundColor: c.border }]} />
          <Ionicons name="arrow-forward" size={13} color={c.accent} />
          <View style={[styles.line, { backgroundColor: c.border }]} />
          <View style={[styles.dot, { backgroundColor: c.accent }]} />
        </View>
        <View style={[styles.routeEnd, { alignItems: 'flex-end' }]}>
          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('to')}</Text>
          <Text style={[styles.routeCity, { color: c.text }]} numberOfLines={1}>
            {L(shipment.destination)}
          </Text>
        </View>
      </View>

      <StatusProgressBar status={shipment.status} />

      {/* Pied */}
      {!compact ? (
        <View style={[styles.footer, { borderTopColor: c.border }]}>
          <ModeBadge mode={shipment.mode} />
          <View style={styles.metaRow}>
            <Ionicons name="cube-outline" size={13} color={c.textMuted} />
            <Text style={[styles.meta, { color: c.textMuted }]}>{formatCbm(shipment.totalCbm, lang)}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={13} color={c.textMuted} />
            <Text style={[styles.meta, { color: c.textMuted }]}>{formatDate(shipment.eta, lang)}</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  topRight: { flexDirection: 'row', alignItems: 'center', marginLeft: Spacing.sm },
  bl: { fontSize: FontSize.md, fontWeight: '800', letterSpacing: 0.3 },
  container: { fontSize: FontSize.sm, marginTop: 2, letterSpacing: 0.4 },

  route: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.lg },
  routeEnd: { flex: 1 },
  routeLabel: { fontSize: FontSize.xs, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  routeCity: { fontSize: FontSize.sm, fontWeight: '700' },
  routeMiddle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3 },
  line: { width: 12, height: 1.5, marginHorizontal: 3 },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  meta: { fontSize: FontSize.xs, marginLeft: 4, fontWeight: '600' },
});
