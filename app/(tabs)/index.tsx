import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { StarLogo } from '@/components/cargo/brand';
import { NavyHeader } from '@/components/cargo/header';
import { LanguagePill } from '@/components/cargo/language-switcher';
import { NotificationBell } from '@/components/cargo/notification-bell';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { SearchBar } from '@/components/cargo/search-bar';
import { WarehouseAddress } from '@/components/cargo/warehouse-address';
import { Button, EmptyState, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';

export default function HomeScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const {
    session,
    searchParcels,
    searchShipments,
    addRecentSearch,
    recentSearches,
    clearRecentSearches,
    myParcels,
    parcelsLoading,
    parcelsFailed,
    refresh,
  } = useApp();

  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    const inProgress = myParcels.filter(
      (p) => p.status === 'preparation' || p.status === 'received' || p.status === 'departed',
    ).length;
    const arrived = myParcels.filter((p) => p.status === 'arrived').length;
    const toPay = myParcels.filter((p) => p.payment.status !== 'paid').length;
    return { inProgress, arrived, toPay };
  }, [myParcels]);

  const runSearch = (value?: string) => {
    const q = (value ?? query).trim();
    if (!q) return;
    const found = searchParcels(q).length > 0 || searchShipments(q).length > 0;
    addRecentSearch(q, found);
    router.push({ pathname: '/results', params: { q } });
  };

  const greeting = session.kind === 'client' ? session.name : t('guest');

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        back={false}
        title={`${t('welcome')}, ${greeting}`}
        subtitle={t('trackParcel')}
        right={
          <View style={styles.headerActions}>
            <LanguagePill onDark />
            <NotificationBell onDark />
          </View>
        }>
        <SearchBar value={query} onChangeText={setQuery} onSubmit={() => runSearch()} onDark />
        <Text style={styles.hint}>{t('searchHint')}</Text>
      </NavyHeader>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          /* Le geste attendu de toute liste : tirer vers le bas pour relire
             le serveur. C'est aussi la sortie de secours quand le chargement
             a échoué. */
          <RefreshControl refreshing={parcelsLoading} onRefresh={refresh} tintColor={c.primary} />
        }>
        <View style={styles.statsRow}>
          <StatTile
            icon="boat-outline"
            value={stats.inProgress}
            label={t('inTransitCount')}
            color={Palette.navy}
            bg={Palette.navy100}
          />
          <StatTile
            icon="location-outline"
            value={stats.arrived}
            label={t('arrivedCount')}
            color={Palette.cyan}
            bg={Palette.cyan100}
          />
          <StatTile
            icon="card-outline"
            value={stats.toPay}
            label={t('toPayCount')}
            color={Palette.red}
            bg={Palette.red100}
          />
        </View>

        {/*
          L'adresse de l'entrepôt, à portée de main : c'est le premier geste
          d'un client qui va commander, avant même d'avoir un colis à suivre.
        */}
        <WarehouseAddress />

        {/*
          Déclarer vient juste après l'adresse : c'est la suite naturelle du
          geste — on copie l'adresse, on commande, on annonce le colis.
        */}
        <Button
          label={t('declareTitle')}
          icon="add-circle-outline"
          variant="primary"
          size="lg"
          onPress={() => router.push('/parcel/declarer')}
          style={{ marginBottom: Spacing.xl }}
        />

        {recentSearches.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle
              title={t('recentSearches')}
              icon="time-outline"
              action={t('clearAll')}
              onAction={clearRecentSearches}
            />
            <View style={styles.chipWrap}>
              {recentSearches.map((r) => (
                <Pressable
                  key={r.query}
                  onPress={() => {
                    setQuery(r.query);
                    runSearch(r.query);
                  }}
                  style={({ pressed }) => [
                    styles.chip,
                    { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.8 : 1 },
                  ]}>
                  <Ionicons
                    name={r.found ? 'search' : 'alert-circle-outline'}
                    size={13}
                    color={r.found ? c.primary : c.textMuted}
                  />
                  <Text style={[styles.chipText, { color: c.text }]}>{r.query}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <SectionTitle
            title={t('myParcels')}
            icon="cube-outline"
            action={myParcels.length > 3 ? t('seeAll') : undefined}
            onAction={() => router.push('/(tabs)/history')}
          />
          {myParcels.length > 0 ? (
            myParcels
              .slice(0, 4)
              .map((p) => (
                <ParcelCard
                  key={p.id}
                  parcel={p}
                  onPress={() => router.push({ pathname: '/parcel/[id]', params: { id: p.id } })}
                />
              ))
          ) : (
            <EmptyState
              icon={parcelsFailed ? 'cloud-offline-outline' : 'cube-outline'}
              title={parcelsFailed ? t('parcelsFailed') : t('emptyParcels')}
              subtitle={parcelsFailed ? t('parcelsFailedHint') : t('emptyParcelsSub')}
            />
          )}
        </View>

        <View style={styles.quickRow}>
          <QuickLink icon="business-outline" label={t('agencies')} onPress={() => router.push('/agencies')} />
          <QuickLink icon="help-buoy-outline" label={t('support')} onPress={() => router.push('/support')} />
          <QuickLink icon="information-circle-outline" label={t('about')} onPress={() => router.push('/about')} />
        </View>

        <View style={styles.footerBrand}>
          <StarLogo size={28} background={c.surfaceAlt} />
          <Text style={[styles.footerText, { color: c.textMuted }]}>
            {t('brandName')} · {t('demoNotice')}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function StatTile({
  icon,
  value,
  label,
  color,
  bg,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  value: number;
  label: string;
  color: string;
  bg: string;
}) {
  const c = useTheme();
  return (
    <View style={[styles.tile, Shadow.sm, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[styles.tileIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={[styles.tileValue, { color: c.text }]}>{value}</Text>
      <Text style={[styles.tileLabel, { color: c.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function QuickLink({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.quick,
        Shadow.sm,
        { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <Ionicons name={icon} size={19} color={c.primary} />
      <Text style={[styles.quickLabel, { color: c.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Sélecteur de langue puis cloche, alignés à droite de l'en-tête.
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  root: { flex: 1 },
  hint: { color: Palette.navy300, fontSize: FontSize.xs, marginTop: Spacing.sm, marginLeft: 2 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  statsRow: { flexDirection: 'row', marginBottom: Spacing.xxl, marginHorizontal: -Spacing.xs },
  tile: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginHorizontal: Spacing.xs,
  },
  tileIcon: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  tileValue: { fontSize: FontSize.xl, fontWeight: '800' },
  tileLabel: { fontSize: FontSize.xs, fontWeight: '600', marginTop: 1 },

  section: { marginBottom: Spacing.xxl },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginRight: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  chipText: { fontSize: FontSize.sm, fontWeight: '600', marginLeft: 5 },

  quickRow: { flexDirection: 'row', marginHorizontal: -Spacing.xs },
  quick: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.xs,
  },
  quickLabel: { fontSize: FontSize.xs, fontWeight: '700', textAlign: 'center', marginTop: 6 },

  footerBrand: { alignItems: 'center', marginTop: Spacing.xxl },
  footerText: { fontSize: FontSize.xs, marginTop: Spacing.sm, textAlign: 'center' },
});
