import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import type { ParcelStatus } from '@/types/parcel';

import { useApp } from '@/store/app-store';

type Filter = 'all' | 'active' | 'arrived' | 'collected' | 'unpaid';

export default function HistoryScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { myParcels } = useApp();
  const [filter, setFilter] = useState<Filter>('all');

  const data = useMemo(() => {
    const active: ParcelStatus[] = ['preparation', 'received', 'departed'];
    switch (filter) {
      case 'active':
        return myParcels.filter((p) => active.includes(p.status));
      case 'arrived':
        return myParcels.filter((p) => p.status === 'arrived');
      case 'collected':
        return myParcels.filter((p) => p.status === 'collected');
      case 'unpaid':
        return myParcels.filter((p) => p.payment.status !== 'paid');
      default:
        return myParcels;
    }
  }, [myParcels, filter]);

  const filters: [Filter, string][] = [
    ['all', t('all')],
    ['active', t('inTransitCount')],
    ['arrived', t('arrivedCount')],
    ['collected', t('collectedCount')],
    ['unpaid', t('toPayCount')],
  ];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader back={false} title={t('myParcels')} subtitle={t('historySub')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {filters.map(([key, label]) => {
            const active = filter === key;
            return (
              <Text
                key={key}
                suppressHighlighting
                onPress={() => setFilter(key)}
                style={[
                  styles.tab,
                  {
                    color: active ? Palette.navy : Palette.white,
                    backgroundColor: active ? Palette.white : 'rgba(255,255,255,0.12)',
                  },
                ]}>
                {label}
              </Text>
            );
          })}
        </ScrollView>
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {data.length > 0 ? (
          data.map((p) => (
            <ParcelCard
              key={p.id}
              parcel={p}
              onPress={() => router.push({ pathname: '/parcel/[id]', params: { id: p.id } })}
            />
          ))
        ) : (
          <EmptyState
            icon="cube-outline"
            title={t('emptyParcels')}
            subtitle={t('emptyParcelsSub')}
            action={t('trackParcel')}
            onAction={() => router.push('/(tabs)')}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },
  tab: {
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginRight: Spacing.sm,
    overflow: 'hidden',
  },
});
