import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PaymentBadge } from '@/components/cargo/payment-badge';
import { StatusBadge } from '@/components/cargo/status-badge';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import { MODE_LABEL_KEY } from '@/lib/status';
import type { Parcel } from '@/types/parcel';

const COL = {
  reference: 132,
  product: 150,
  quantity: 54,
  recipient: 150,
  agency: 140,
  mode: 88,
  measure: 92,
  amount: 92,
  payment: 96,
  status: 110,
  date: 96,
  actions: 78,
} as const;

const ROW_HEIGHT = 56;

/**
 * Vue tableau du colisage — première colonne figée sur la référence,
 * défilement horizontal sur les autres colonnes. Même mécanique que le
 * manifeste, appliquée aux colis.
 */
export function ParcelBoard({
  parcels,
  onOpen,
}: {
  parcels: Parcel[];
  onOpen: (id: string) => void;
}) {
  const c = useTheme();
  const { t, lang } = useI18n();

  const header = (label: string, width: number, align: 'left' | 'right' = 'left') => (
    <Text
      key={label + width}
      style={[styles.headerCell, { width, textAlign: align }]}
      numberOfLines={2}>
      {label}
    </Text>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.hintRow}>
        <Ionicons name="swap-horizontal" size={13} color={c.textMuted} />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('swipeHint')}</Text>
      </View>

      <View style={[styles.frame, { borderColor: c.border, backgroundColor: c.surface }]}>
        <View style={styles.split}>
          {/* Colonne figée */}
          <View style={[styles.frozen, { borderRightColor: c.borderStrong }]}>
            <View style={[styles.headerRow, { backgroundColor: c.primary, width: COL.reference }]}>
              {header(t('reference'), COL.reference)}
            </View>
            <ScrollView showsVerticalScrollIndicator={false} scrollEnabled={false}>
              {parcels.map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => onOpen(p.id)}
                  style={({ pressed }) => [
                    styles.bodyRow,
                    {
                      width: COL.reference,
                      backgroundColor: i % 2 ? c.surfaceAlt : c.surface,
                      borderBottomColor: c.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}>
                  <Text style={[styles.refText, { color: c.text }]} numberOfLines={2}>
                    {p.reference}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Colonnes défilantes */}
          <ScrollView horizontal showsHorizontalScrollIndicator bounces={false}>
            <View>
              <View style={[styles.headerRow, { backgroundColor: c.primary }]}>
                {header(t('productName'), COL.product)}
                {header(t('colQty'), COL.quantity, 'right')}
                {header(t('recipient'), COL.recipient)}
                {header(t('agency'), COL.agency)}
                {header(t('mode'), COL.mode)}
                {header(t('volume') + ' / ' + t('weight'), COL.measure, 'right')}
                {header(t('pricingTotal'), COL.amount, 'right')}
                {header(t('payment'), COL.payment)}
                {header(t('currentStatus'), COL.status)}
                {header(t('createdOn'), COL.date)}
                {header(t('actionsColumn'), COL.actions)}
              </View>

              {parcels.map((p, i) => {
                const origin = agencyById(p.originAgencyId);
                const destination = agencyById(p.destinationAgencyId);
                const measure =
                  p.pricing.unit === 'kg'
                    ? `${formatNumber(p.pricing.measure, lang, 1)} kg`
                    : `${formatNumber(p.pricing.measure, lang, 2)} CBM`;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => onOpen(p.id)}
                    style={({ pressed }) => [
                      styles.bodyRow,
                      {
                        backgroundColor: i % 2 ? c.surfaceAlt : c.surface,
                        borderBottomColor: c.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <Text style={[styles.cell, { width: COL.product, color: c.text }]} numberOfLines={2}>
                      {p.productName || p.description}
                    </Text>
                    <Text
                      style={[styles.cell, styles.num, { width: COL.quantity, color: c.text }]}
                      numberOfLines={1}>
                      {p.quantity}
                    </Text>
                    <View style={{ width: COL.recipient, paddingHorizontal: Spacing.sm }}>
                      <Text style={[styles.cellTight, { color: c.text }]} numberOfLines={1}>
                        {p.recipient.name}
                      </Text>
                      <Text style={[styles.cellSub, { color: c.textMuted }]} numberOfLines={1}>
                        {p.recipient.kind === 'account' ? p.recipient.accountId : t('recipientGuest')}
                      </Text>
                    </View>
                    <View style={{ width: COL.agency, paddingHorizontal: Spacing.sm }}>
                      <Text style={[styles.cellTight, { color: c.text }]} numberOfLines={1}>
                        {origin?.city ?? '—'}
                      </Text>
                      <Text style={[styles.cellSub, { color: c.textMuted }]} numberOfLines={1}>
                        → {destination?.city ?? '—'}
                      </Text>
                    </View>
                    <Text style={[styles.cell, { width: COL.mode, color: c.textMuted }]} numberOfLines={1}>
                      {t(MODE_LABEL_KEY[p.mode])}
                    </Text>
                    <Text
                      style={[styles.cell, styles.num, { width: COL.measure, color: c.text }]}
                      numberOfLines={1}>
                      {measure}
                    </Text>
                    <Text
                      style={[styles.cell, styles.num, { width: COL.amount, color: c.accent, fontWeight: '800' }]}
                      numberOfLines={1}>
                      {formatCurrency(p.pricing.total, lang)}
                    </Text>
                    <View style={{ width: COL.payment, paddingHorizontal: Spacing.sm }}>
                      <PaymentBadge status={p.payment.status} small />
                    </View>
                    <View style={{ width: COL.status, paddingHorizontal: Spacing.sm }}>
                      <StatusBadge status={p.status} />
                    </View>
                    <Text style={[styles.cell, { width: COL.date, color: c.textMuted }]} numberOfLines={1}>
                      {formatDate(p.createdAt, lang)}
                    </Text>
                    <View style={[styles.actionsCell, { width: COL.actions }]}>
                      <View style={[styles.action, { backgroundColor: c.primarySoft }]}>
                        <Ionicons name="eye-outline" size={14} color={c.primary} />
                      </View>
                      <View style={[styles.action, { backgroundColor: c.accentSoft }]}>
                        <Ionicons name="create-outline" size={14} color={c.accent} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: Spacing.lg },
  hintRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  hint: { fontSize: FontSize.xs, marginLeft: 5, fontStyle: 'italic' },
  frame: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.md, overflow: 'hidden' },
  split: { flexDirection: 'row', flex: 1 },
  frozen: { borderRightWidth: StyleSheet.hairlineWidth },
  headerRow: { flexDirection: 'row', alignItems: 'center', height: 44 },
  headerCell: {
    fontSize: 9,
    fontWeight: '800',
    color: Palette.white,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    paddingHorizontal: Spacing.sm,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cell: { fontSize: FontSize.xs, paddingHorizontal: Spacing.sm, fontWeight: '600' },
  cellTight: { fontSize: FontSize.xs, fontWeight: '700' },
  cellSub: { fontSize: 9, marginTop: 1 },
  num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  refText: { fontSize: FontSize.xs, fontWeight: '800', paddingHorizontal: Spacing.sm, letterSpacing: 0.3 },
  actionsCell: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm },
  action: {
    width: 26,
    height: 26,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
});
