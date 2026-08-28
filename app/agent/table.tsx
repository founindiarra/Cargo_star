import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PackingTable } from '@/components/cargo/packing-table';
import { ParcelBoard } from '@/components/cargo/parcel-board';
import { PaymentBadge } from '@/components/cargo/payment-badge';
import { SearchBar } from '@/components/cargo/search-bar';
import { StatusBadge } from '@/components/cargo/status-badge';
import { Card, EmptyState, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate } from '@/lib/format';
import { STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import { LIFECYCLE, type ParcelStatus } from '@/types/parcel';

type Source = 'parcels' | 'manifest';
type Density = 'rows' | 'grid';

/**
 * Tableau de colisage de l'espace agent.
 *
 * Deux sources :
 *  - « Colis » : tous les colis du périmètre de l'agent, avec les colonnes
 *    demandées (référence, produit, quantité, destinataire, agence, mode,
 *    poids/volume, montant, paiement, statut, date, actions) ;
 *  - « Manifeste » : le colisage détaillé d'une expédition, rendu par le
 *    composant PackingTable déjà existant.
 *
 * Deux densités : liste structurée (par défaut, pensée pour le smartphone)
 * et tableau à colonne figée avec défilement horizontal.
 */
export default function AgentTableScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { visibleParcels, searchParcels, shipments, scopeLabel, parcelsOfShipment } = useApp();

  const [source, setSource] = useState<Source>('parcels');
  const [density, setDensity] = useState<Density>('rows');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ParcelStatus | 'all'>('all');
  const [shipmentId, setShipmentId] = useState<string>(shipments[0]?.id ?? '');

  const rows = useMemo(() => {
    const base = query.trim() ? searchParcels(query) : visibleParcels;
    return status === 'all' ? base : base.filter((p) => p.status === status);
  }, [visibleParcels, searchParcels, query, status]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      amount: rows.reduce((s, p) => s + p.pricing.total, 0),
      unpaid: rows.filter((p) => p.payment.status !== 'paid').length,
    }),
    [rows],
  );

  const shipment = shipments.find((s) => s.id === shipmentId);
  const scopeCity = scopeLabel && scopeLabel !== 'all' ? agencyById(scopeLabel)?.city : null;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        back={false}
        title={t('packingBoard')}
        subtitle={scopeCity ? `${t('scopeAgency')} · ${scopeCity}` : t('scopeNetwork')}>
        <View style={styles.segment}>
          {(
            [
              ['parcels', t('byParcel')],
              ['manifest', t('byShipment')],
            ] as [Source, string][]
          ).map(([key, label]) => {
            const active = source === key;
            return (
              <Text
                key={key}
                suppressHighlighting
                onPress={() => setSource(key)}
                style={[
                  styles.segmentItem,
                  {
                    color: active ? Palette.navy : Palette.white,
                    backgroundColor: active ? Palette.white : 'rgba(255,255,255,0.12)',
                  },
                ]}>
                {label}
              </Text>
            );
          })}
        </View>
      </NavyHeader>

      {source === 'parcels' ? (
        <>
          {/* Recherche et filtres */}
          <View style={[styles.toolbar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
            <View style={styles.searchWrap}>
              <SearchBar value={query} onChangeText={setQuery} onSubmit={() => {}} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              <Filter label={t('all')} active={status === 'all'} onPress={() => setStatus('all')} />
              {LIFECYCLE.map((s) => (
                <Filter
                  key={s}
                  label={t(STATUS_LABEL_KEY[s])}
                  active={status === s}
                  onPress={() => setStatus(s)}
                />
              ))}
            </ScrollView>

            <View style={styles.totalsRow}>
              <Text style={[styles.totalsText, { color: c.textMuted }]}>
                {t('resultCount', { count: totals.count })} · {formatCurrency(totals.amount, lang)}
                {totals.unpaid > 0 ? ` · ${totals.unpaid} ${t('unpaidParcels').toLowerCase()}` : ''}
              </Text>
              <Pressable
                onPress={() => setDensity((d) => (d === 'rows' ? 'grid' : 'rows'))}
                hitSlop={8}
                style={[styles.densityToggle, { backgroundColor: c.primarySoft }]}>
                <Ionicons
                  name={density === 'rows' ? 'grid-outline' : 'list-outline'}
                  size={14}
                  color={c.primary}
                />
                <Text style={[styles.densityLabel, { color: c.primary }]}>
                  {density === 'rows' ? t('viewTable') : t('viewList')}
                </Text>
              </Pressable>
            </View>
          </View>

          {rows.length === 0 ? (
            <EmptyState icon="cube-outline" title={t('noResults')} subtitle={t('noResultsSub')} />
          ) : density === 'grid' ? (
            <ParcelBoard
              parcels={rows}
              onOpen={(id) => router.push({ pathname: '/agent/parcel/[id]', params: { id } })}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {rows.map((p) => {
                const origin = agencyById(p.originAgencyId);
                const destination = agencyById(p.destinationAgencyId);
                const measure =
                  p.pricing.unit === 'kg'
                    ? `${p.pricing.measure} kg`
                    : `${p.pricing.measure.toLocaleString('fr-FR')} CBM`;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
                    style={({ pressed }) => [
                      styles.row,
                      { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.9 : 1 },
                    ]}>
                    {/* Ligne 1 — référence, statut, paiement */}
                    <View style={styles.rowTop}>
                      <Text style={[styles.reference, { color: c.text }]} numberOfLines={1}>
                        {p.reference}
                      </Text>
                      <StatusBadge status={p.status} />
                    </View>

                    {/* Ligne 2 — produit et destinataire */}
                    <Text style={[styles.product, { color: c.text }]} numberOfLines={1}>
                      {p.productName || p.description}
                    </Text>
                    <Text style={[styles.recipient, { color: c.textMuted }]} numberOfLines={1}>
                      <Ionicons name="person-outline" size={11} color={c.textMuted} /> {p.recipient.name}
                      {p.recipient.kind === 'account' ? ` · ${p.recipient.accountId}` : ''}
                    </Text>

                    {/* Ligne 3 — cellules de données */}
                    <View style={[styles.cells, { borderTopColor: c.border }]}>
                      <Cell label={t('quantity')} value={String(p.quantity)} />
                      <Cell label={p.pricing.unit === 'kg' ? t('weight') : t('volume')} value={measure} />
                      <Cell label={t('mode')} value={t(`mode${p.mode === 'sea' ? 'Sea' : p.mode === 'air' ? 'Air' : 'Groupage'}` as 'modeSea')} />
                      <Cell label={t('agency')} value={`${origin?.city ?? '—'} → ${destination?.city ?? '—'}`} wide />
                    </View>

                    {/* Ligne 4 — montant, paiement, date, actions */}
                    <View style={[styles.rowBottom, { borderTopColor: c.border }]}>
                      <Text style={[styles.amount, { color: c.accent }]}>
                        {formatCurrency(p.pricing.total, lang)}
                      </Text>
                      <PaymentBadge status={p.payment.status} small />
                      <Text style={[styles.date, { color: c.textMuted }]}>
                        {formatDate(p.createdAt, lang)}
                      </Text>
                      <View style={styles.actions}>
                        <Action
                          icon="eye-outline"
                          onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
                        />
                        <Action
                          icon="qr-code-outline"
                          onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
                        />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </>
      ) : (
        /* ---------------- Manifeste par expédition ---------------- */
        <ScrollView contentContainerStyle={styles.manifest} showsVerticalScrollIndicator={false}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {shipments.map((s) => (
              <Filter
                key={s.id}
                label={s.billOfLading}
                active={shipmentId === s.id}
                onPress={() => setShipmentId(s.id)}
              />
            ))}
          </ScrollView>

          {shipment ? (
            <>
              <SectionTitle title={shipment.billOfLading} icon="albums-outline" />
              <Card style={{ marginBottom: Spacing.lg }}>
                <View style={styles.shipMeta}>
                  <MetaCell label={t('containerNumber')} value={shipment.containerNumber} />
                  <MetaCell label={t('carrier')} value={shipment.carrier} />
                </View>
                <View style={styles.shipMeta}>
                  <MetaCell label={t('totalPackages')} value={String(shipment.totalPackages)} />
                  <MetaCell
                    label={t('totalAmount')}
                    value={formatCurrency(shipment.totalAmount, lang)}
                  />
                </View>
              </Card>

              <PackingTable
                items={shipment.packing}
                totals={{
                  packages: shipment.totalPackages,
                  cbm: shipment.totalCbm,
                  amount: shipment.totalAmount,
                }}
              />

              <View style={{ height: Spacing.xl }} />
              <SectionTitle
                title={`${t('parcelsOfShipment')} (${parcelsOfShipment(shipment.id).length})`}
                icon="cube-outline"
              />
              {parcelsOfShipment(shipment.id).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
                  style={({ pressed }) => [
                    styles.miniRow,
                    { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.85 : 1 },
                  ]}>
                  <Text style={[styles.miniRef, { color: c.text }]}>{p.reference}</Text>
                  <StatusBadge status={p.status} />
                  <PaymentBadge status={p.payment.status} small />
                </Pressable>
              ))}
            </>
          ) : (
            <EmptyState icon="albums-outline" title={t('noResults')} />
          )}
        </ScrollView>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */

function Cell({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  const c = useTheme();
  return (
    <View style={[styles.cell, wide && { flexBasis: '100%' }]}>
      <Text style={[styles.cellLabel, { color: c.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.cellValue, { color: c.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.cellLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.cellValue, { color: c.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function Filter({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Text
      suppressHighlighting
      onPress={onPress}
      style={[
        styles.filter,
        { color: active ? Palette.white : c.textMuted, backgroundColor: active ? c.primary : c.surfaceAlt },
      ]}>
      {label}
    </Text>
  );
}

function Action({
  icon,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: c.primarySoft, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Ionicons name={icon} size={14} color={c.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  segment: { flexDirection: 'row' },
  segmentItem: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.md,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginHorizontal: Spacing.xs,
    overflow: 'hidden',
  },

  toolbar: { paddingTop: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  searchWrap: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md },
  filters: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm },
  filter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginRight: Spacing.sm,
    overflow: 'hidden',
  },
  totalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  totalsText: { flex: 1, fontSize: FontSize.xs, fontWeight: '600' },
  densityToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  densityLabel: { fontSize: 10, fontWeight: '800', marginLeft: 4 },

  list: { padding: Spacing.lg, paddingBottom: Spacing.huge },
  row: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reference: { fontSize: FontSize.base, fontWeight: '800', letterSpacing: 0.6, flex: 1, marginRight: Spacing.sm },
  product: { fontSize: FontSize.sm, fontWeight: '600', marginTop: 4 },
  recipient: { fontSize: FontSize.xs, marginTop: 2 },

  cells: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  cell: { flexBasis: '33.33%', paddingRight: Spacing.sm, marginBottom: 4 },
  cellLabel: { fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.4, fontWeight: '700' },
  cellValue: { fontSize: FontSize.xs, fontWeight: '700', marginTop: 1 },

  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  amount: { fontSize: FontSize.sm, fontWeight: '800', marginRight: Spacing.sm },
  date: { fontSize: 10, marginLeft: Spacing.sm, flex: 1 },
  actions: { flexDirection: 'row' },
  action: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.xs,
  },

  manifest: { padding: Spacing.lg, paddingBottom: Spacing.huge },
  shipMeta: { flexDirection: 'row', marginBottom: Spacing.md },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.xs,
  },
  miniRef: { flex: 1, fontSize: FontSize.sm, fontWeight: '800', letterSpacing: 0.5 },
});
