import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDate } from '@/lib/format';
import { STATUS_ICON, STATUS_LABEL_KEY } from '@/lib/status';
import type { TrackingEvent } from '@/types/shipment';

export function Timeline({ events }: { events: TrackingEvent[] }) {
  const c = useTheme();
  const { t, L, lang } = useI18n();
  const lastDone = events.reduce((acc, e, i) => (e.done ? i : acc), -1);

  return (
    <View>
      {events.map((event, index) => {
        const isCurrent = index === lastDone;
        const isLast = index === events.length - 1;
        const activeColor = isCurrent ? c.accent : event.done ? c.primary : c.borderStrong;
        const bubbleBg = isCurrent ? c.accent : event.done ? c.primary : c.surfaceAlt;

        return (
          <View key={`${event.status}-${index}`} style={styles.row}>
            {/* Rail */}
            <View style={styles.rail}>
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor: bubbleBg,
                    borderColor: isCurrent ? c.accentSoft : 'transparent',
                    borderWidth: isCurrent ? 4 : 0,
                  },
                ]}>
                <Ionicons
                  name={STATUS_ICON[event.status] as React.ComponentProps<typeof Ionicons>['name']}
                  size={15}
                  color={event.done ? Palette.white : c.textMuted}
                />
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.connector,
                    { backgroundColor: event.done && events[index + 1]?.done ? c.primary : c.border },
                  ]}
                />
              ) : null}
            </View>

            {/* Contenu */}
            <View style={[styles.content, isLast && { paddingBottom: 0 }]}>
              <View style={styles.headerRow}>
                <Text
                  style={[
                    styles.title,
                    { color: event.done ? c.text : c.textMuted },
                    isCurrent && { color: activeColor },
                  ]}>
                  {t(STATUS_LABEL_KEY[event.status])}
                </Text>
                <Text style={[styles.date, { color: c.textMuted }]}>{formatDate(event.date, lang)}</Text>
              </View>
              <Text style={[styles.location, { color: c.textMuted }]} numberOfLines={2}>
                {L(event.location)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  rail: { width: 34, alignItems: 'center' },
  bubble: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  connector: { width: 2, flex: 1, minHeight: 22, marginVertical: 2 },
  content: { flex: 1, paddingLeft: Spacing.md, paddingBottom: Spacing.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: FontSize.base, fontWeight: '700', flexShrink: 1 },
  date: { fontSize: FontSize.xs, fontWeight: '600', marginLeft: Spacing.sm },
  location: { fontSize: FontSize.sm, marginTop: 2 },
});
