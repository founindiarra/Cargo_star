import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { SearchBar } from '@/components/cargo/search-bar';
import { ShipmentCard } from '@/components/cargo/shipment-card';
import { EmptyState, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

export default function ResultsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { searchParcels, searchShipments, addRecentSearch } = useApp();

  const params = useLocalSearchParams<{ q?: string }>();
  const initial = typeof params.q === 'string' ? params.q : '';
  const [query, setQuery] = useState(initial);
  const [submitted, setSubmitted] = useState(initial);

  const parcels = useMemo(() => searchParcels(submitted), [searchParcels, submitted]);
  const shipments = useMemo(() => searchShipments(submitted), [searchShipments, submitted]);
  const total = parcels.length + shipments.length;

  const runSearch = () => {
    const q = query.trim();
    if (!q) return;
    setSubmitted(q);
    addRecentSearch(q, searchParcels(q).length > 0 || searchShipments(q).length > 0);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('results')} subtitle={`${t('resultsFor')} ${submitted}`} back>
        <SearchBar value={query} onChangeText={setQuery} onSubmit={runSearch} onDark />
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {total === 0 ? (
          <EmptyState
            icon="search-outline"
            title={t('noResults')}
            subtitle={t('noResultsSub')}
            action={t('back')}
            onAction={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          />
        ) : (
          <>
            <Text style={[styles.count, { color: c.textMuted }]}>{t('resultCount', { count: total })}</Text>

            {parcels.length ? (
              <>
                <SectionTitle title={t('parcelsSection')} icon="cube-outline" />
                {parcels.map((p) => (
                  <ParcelCard
                    key={p.id}
                    parcel={p}
                    onPress={() => router.push({ pathname: '/parcel/[id]', params: { id: p.id } })}
                  />
                ))}
              </>
            ) : null}

            {shipments.length ? (
              <>
                <View style={{ height: Spacing.lg }} />
                <SectionTitle title={t('shipmentsSection')} icon="albums-outline" />
                {shipments.map((s) => (
                  <ShipmentCard
                    key={s.id}
                    shipment={s}
                    onPress={() => router.push({ pathname: '/shipment/[id]', params: { id: s.id } })}
                  />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },
  count: { fontSize: FontSize.sm, fontWeight: '600', marginBottom: Spacing.md },
});
