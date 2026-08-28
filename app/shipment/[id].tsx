import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavyHeader } from '@/components/cargo/header';
import { PackingTable } from '@/components/cargo/packing-table';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { ModeBadge, StatusBadge, StatusProgressBar } from '@/components/cargo/status-badge';
import { Timeline } from '@/components/cargo/timeline';
import { Card, EmptyState, Field, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { daysUntil, formatCbm, formatCurrency, formatDate, formatNumber } from '@/lib/format';
import { useApp } from '@/store/app-store';

type Tab = 'tracking' | 'packing' | 'parcels';

export default function ShipmentDetailScreen() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, L, lang } = useI18n();
  const { getShipment, parcelsOfShipment } = useApp();

  const { id } = useLocalSearchParams<{ id: string }>();
  const shipment = getShipment(String(id));
  const [tab, setTab] = useState<Tab>('tracking');

  if (!shipment) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('shipmentDetail')} back />
        <EmptyState
          icon="alert-circle-outline"
          title={t('noResults')}
          subtitle={t('noResultsSub')}
          action={t('back')}
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        />
      </View>
    );
  }

  const parcels = parcelsOfShipment(shipment.id);
  const agency = agencyById(shipment.agencyId);
  const remaining = daysUntil(shipment.eta);

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={shipment.billOfLading} subtitle={shipment.containerNumber} back compact>
        <View style={styles.headerMeta}>
          <View style={styles.headerBadges}>
            <StatusBadge status={shipment.status} />
            <View style={{ width: Spacing.sm }} />
            <ModeBadge mode={shipment.mode} />
          </View>
          {shipment.status !== 'collected' ? (
            <View style={styles.eta}>
              <Ionicons name="time-outline" size={13} color={Palette.white} />
              <Text style={styles.etaText}>
                {remaining >= 0 ? `${remaining} ${t('days')}` : formatDate(shipment.eta, lang)}
              </Text>
            </View>
          ) : null}
        </View>
      </NavyHeader>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.huge }]}
        showsVerticalScrollIndicator={false}>
        {/* Trajet */}
        <Card style={{ marginBottom: Spacing.xl }}>
          <View style={styles.routeRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('origin')}</Text>
              <Text style={[styles.routeCity, { color: c.text }]}>{L(shipment.origin)}</Text>
              <Text style={[styles.routeDate, { color: c.textMuted }]}>
                {formatDate(shipment.loadingDate, lang)}
              </Text>
            </View>
            <View style={styles.routeArrow}>
              <Ionicons name="arrow-forward-circle" size={26} color={c.accent} />
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('destination')}</Text>
              <Text style={[styles.routeCity, { color: c.text, textAlign: 'right' }]}>
                {L(shipment.destination)}
              </Text>
              <Text style={[styles.routeDate, { color: c.textMuted }]}>{formatDate(shipment.eta, lang)}</Text>
            </View>
          </View>
          <View style={{ marginTop: Spacing.lg }}>
            <StatusProgressBar status={shipment.status} />
          </View>
        </Card>

        {/* Informations */}
        <SectionTitle title={t('generalInfo')} icon="information-circle-outline" />
        <Card style={{ marginBottom: Spacing.xl }}>
          <View style={styles.grid}>
            <Field label={t('consignee')} value={shipment.consignee.name} icon="person-outline" />
            <Field label={t('phone')} value={shipment.consignee.phone} icon="call-outline" mono />
          </View>
          <View style={styles.grid}>
            <Field label={t('carrier')} value={shipment.carrier} icon="boat-outline" />
            <Field label={t('vessel')} value={shipment.vessel ?? '—'} icon="navigate-outline" />
          </View>
          <View style={styles.grid}>
            <Field label={t('loadingDate')} value={formatDate(shipment.loadingDate, lang)} icon="calendar-outline" />
            <Field label={t('eta')} value={formatDate(shipment.eta, lang)} icon="flag-outline" />
          </View>
          <View style={[styles.grid, { marginBottom: -Spacing.lg }]}>
            <Field label={t('agency')} value={agency ? agency.city : '—'} icon="business-outline" />
            <Field label={t('shipper')} value={shipment.shipper.name} icon="cube-outline" />
          </View>
        </Card>

        {/* Totaux */}
        <View style={styles.totalsRow}>
          <TotalTile
            icon="cube-outline"
            label={t('totalPackages')}
            value={formatNumber(shipment.totalPackages, lang)}
          />
          <TotalTile icon="albums-outline" label={t('totalCbm')} value={formatCbm(shipment.totalCbm, lang)} />
          <TotalTile
            icon="pricetag-outline"
            label={t('totalAmount')}
            value={formatCurrency(shipment.totalAmount, lang)}
            accent
          />
        </View>

        {/* Onglets */}
        <View style={[styles.tabs, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
          {(
            [
              ['tracking', t('timeline')],
              ['packing', t('packingList')],
              ['parcels', `${t('parcelsSection')} (${parcels.length})`],
            ] as [Tab, string][]
          ).map(([key, label]) => {
            const active = tab === key;
            return (
              <Text
                key={key}
                onPress={() => setTab(key)}
                suppressHighlighting
                style={[
                  styles.tab,
                  { color: active ? Palette.white : c.textMuted, backgroundColor: active ? c.primary : 'transparent' },
                ]}>
                {label}
              </Text>
            );
          })}
        </View>

        {tab === 'tracking' ? (
          <Card>
            <Timeline events={shipment.events} />
          </Card>
        ) : null}

        {tab === 'packing' ? (
          <PackingTable
            items={shipment.packing}
            totals={{
              packages: shipment.totalPackages,
              cbm: shipment.totalCbm,
              amount: shipment.totalAmount,
            }}
          />
        ) : null}

        {tab === 'parcels' ? (
          parcels.length ? (
            parcels.map((p) => (
              <ParcelCard
                key={p.id}
                parcel={p}
                onPress={() => router.push({ pathname: '/parcel/[id]', params: { id: p.id } })}
              />
            ))
          ) : (
            <EmptyState icon="cube-outline" title={t('emptyParcels')} subtitle={t('parcelsOfShipment')} />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function TotalTile({
  icon,
  label,
  value,
  accent = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  accent?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={[styles.totalTile, Shadow.sm, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Ionicons name={icon} size={15} color={accent ? c.accent : c.primary} />
      <Text style={[styles.totalValue, { color: accent ? c.accent : c.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.totalLabel, { color: c.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl },

  headerMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBadges: { flexDirection: 'row', alignItems: 'center' },
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  etaText: { color: Palette.white, fontSize: FontSize.xs, fontWeight: '700', marginLeft: 4 },

  routeRow: { flexDirection: 'row', alignItems: 'center' },
  routeArrow: { paddingHorizontal: Spacing.md },
  routeLabel: { fontSize: FontSize.xs, textTransform: 'uppercase', letterSpacing: 0.5 },
  routeCity: { fontSize: FontSize.md, fontWeight: '800', marginTop: 3 },
  routeDate: { fontSize: FontSize.xs, marginTop: 2 },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },

  totalsRow: { flexDirection: 'row', marginBottom: Spacing.xl, marginHorizontal: -Spacing.xs },
  totalTile: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginHorizontal: Spacing.xs,
  },
  totalValue: { fontSize: FontSize.base, fontWeight: '800', marginTop: Spacing.sm },
  totalLabel: { fontSize: FontSize.xs, marginTop: 1 },

  tabs: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 4,
    marginBottom: Spacing.lg,
  },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: Spacing.md - 2,
    borderRadius: Radius.sm,
    fontSize: FontSize.xs,
    fontWeight: '700',
    overflow: 'hidden',
  },
});
