import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import {
  MODE_ICON,
  MODE_LABEL_KEY,
  STATUS_COLOR,
  STATUS_ICON,
  STATUS_LABEL_KEY,
  statusProgress,
} from '@/lib/status';
import type { ParcelStatus, TransportMode } from '@/types/parcel';

export function StatusBadge({ status }: { status: ParcelStatus }) {
  const { t } = useI18n();
  const color = STATUS_COLOR[status];
  return <Badge label={t(STATUS_LABEL_KEY[status])} fg={color.fg} bg={color.bg} icon={STATUS_ICON[status]} />;
}

export function ModeBadge({ mode }: { mode: TransportMode }) {
  const { t } = useI18n();
  const c = useTheme();
  return (
    <View style={[styles.mode, { backgroundColor: c.primarySoft }]}>
      <Ionicons name={MODE_ICON[mode]} size={12} color={c.primary} />
      <Text style={[styles.modeLabel, { color: c.primary }]}>{t(MODE_LABEL_KEY[mode])}</Text>
    </View>
  );
}

/** Barre de progression fine reflétant l'avancement dans le cycle de vie */
export function StatusProgressBar({
  status,
  preparationSkipped = false,
}: {
  status: ParcelStatus;
  preparationSkipped?: boolean;
}) {
  const c = useTheme();
  const progress = statusProgress(status, preparationSkipped);
  const fill = status === 'collected' ? Palette.green : c.accent;
  return (
    <View style={[styles.track, { backgroundColor: c.isDark ? c.border : Palette.gray200 }]}>
      <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  modeLabel: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 4 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
