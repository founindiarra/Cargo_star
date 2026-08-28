import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDateTime } from '@/lib/format';
import { STATUS_COLOR, STATUS_HINT_KEY, STATUS_ICON, STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';

export default function NotificationsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { notifications, markNotificationRead, markAllNotificationsRead, unreadCount } = useApp();

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        back={false}
        title={t('notifications')}
        subtitle={unreadCount > 0 ? `${unreadCount} · ${t('statusChanged')}` : undefined}
        right={
          notifications.length > 0 ? (
            <Pressable onPress={markAllNotificationsRead} hitSlop={8} style={styles.markAll}>
              <Ionicons name="checkmark-done" size={16} color={Palette.white} />
            </Pressable>
          ) : null
        }
      />

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title={t('noNotifications')}
            subtitle={t('noNotificationsSub')}
            action={t('trackParcel')}
            onAction={() => router.push('/(tabs)')}
          />
        }
        renderItem={({ item }) => {
          const color = STATUS_COLOR[item.status];
          return (
            <Pressable
              onPress={() => {
                markNotificationRead(item.id);
                router.push({ pathname: '/parcel/[id]', params: { id: item.parcelId } });
              }}
              style={({ pressed }) => [
                styles.row,
                Shadow.sm,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderLeftColor: item.read ? c.border : c.accent,
                  borderLeftWidth: item.read ? StyleSheet.hairlineWidth : 3,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}>
              <View style={[styles.icon, { backgroundColor: color.bg }]}>
                <Ionicons name={STATUS_ICON[item.status]} size={18} color={color.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.rowTop}>
                  <Text style={[styles.reference, { color: c.text }]} numberOfLines={1}>
                    {item.reference}
                  </Text>
                  {!item.read ? <View style={[styles.dot, { backgroundColor: c.accent }]} /> : null}
                </View>
                <Text style={[styles.message, { color: c.text }]} numberOfLines={1}>
                  {t('statusChanged')} — {t(STATUS_LABEL_KEY[item.status])}
                </Text>
                <Text style={[styles.hint, { color: c.textMuted }]} numberOfLines={2}>
                  {t(STATUS_HINT_KEY[item.status])}
                </Text>
                <Text style={[styles.date, { color: c.textMuted }]}>
                  {formatDateTime(item.date, lang)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },
  markAll: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center' },
  reference: { fontSize: FontSize.base, fontWeight: '800', flexShrink: 1, letterSpacing: 0.5 },
  dot: { width: 7, height: 7, borderRadius: 4, marginLeft: Spacing.sm },
  message: { fontSize: FontSize.sm, fontWeight: '600', marginTop: 2 },
  hint: { fontSize: FontSize.xs, marginTop: 1 },
  date: { fontSize: 10, marginTop: 3 },
});
