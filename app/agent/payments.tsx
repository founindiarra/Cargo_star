import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PaymentBadge } from '@/components/cargo/payment-badge';
import { EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate } from '@/lib/format';
import { useApp } from '@/store/app-store';
import type { PaymentStatus } from '@/types/parcel';

type Filter = 'unpaid' | 'partial' | 'paid' | 'all';

/** Suivi des encaissements sur le périmètre de l'agent. */
export default function AgentPaymentsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { visibleParcels } = useApp();
  const [filter, setFilter] = useState<Filter>('unpaid');

  const totals = useMemo(() => {
    const due = visibleParcels.reduce((s, p) => s + p.pricing.total, 0);
    const paid = visibleParcels.reduce((s, p) => s + p.payment.paidAmount, 0);
    return { due, paid, balance: due - paid };
  }, [visibleParcels]);

  const rows = useMemo(() => {
    const list =
      filter === 'all'
        ? visibleParcels
        : visibleParcels.filter((p) => p.payment.status === (filter as PaymentStatus));
    return [...list].sort((a, b) => b.payment.balance - a.payment.balance);
  }, [visibleParcels, filter]);

  const filters: [Filter, string][] = [
    ['unpaid', t('paymentUnpaid')],
    ['partial', t('paymentPartial')],
    ['paid', t('paymentPaid')],
    ['all', t('all')],
  ];

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('paymentsSection')} subtitle={t('paymentsSub')} back>
        <View style={styles.kpis}>
          <Kpi label={t('amountDue')} value={formatCurrency(totals.due, lang)} />
          <Kpi label={t('amountPaid')} value={formatCurrency(totals.paid, lang)} />
          <Kpi label={t('amountBalance')} value={formatCurrency(totals.balance, lang)} accent />
        </View>
      </NavyHeader>

      <View style={[styles.filters, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        {filters.map(([key, label]) => {
          const active = filter === key;
          return (
            <Text
              key={key}
              suppressHighlighting
              onPress={() => setFilter(key)}
              style={[
                styles.filter,
                {
                  color: active ? Palette.white : c.textMuted,
                  backgroundColor: active ? c.primary : c.surfaceAlt,
                },
              ]}>
              {label}
            </Text>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {rows.length === 0 ? (
          <EmptyState icon="checkmark-done-outline" title={t('noResults')} subtitle={t('paymentsSub')} />
        ) : (
          rows.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
              style={({ pressed }) => [
                styles.row,
                Shadow.sm,
                { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.9 : 1 },
              ]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reference, { color: c.text }]} numberOfLines={1}>
                  {p.reference}
                </Text>
                <Text style={[styles.recipient, { color: c.textMuted }]} numberOfLines={1}>
                  {p.recipient.name} · {formatDate(p.createdAt, lang)}
                </Text>
                <View style={styles.badgeRow}>
                  <PaymentBadge status={p.payment.status} small />
                  <Text style={[styles.detail, { color: c.textMuted }]}>
                    {formatCurrency(p.payment.paidAmount, lang)} / {formatCurrency(p.pricing.total, lang)}
                  </Text>
                </View>
              </View>
              <View style={styles.right}>
                <Text
                  style={[styles.balance, { color: p.payment.balance > 0 ? c.accent : '#15803D' }]}>
                  {formatCurrency(p.payment.balance, lang)}
                </Text>
                <Ionicons name="chevron-forward" size={15} color={c.textMuted} />
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function Kpi({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.kpiValue, accent && { color: Palette.red300 }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  kpis: { flexDirection: 'row' },
  kpi: { flex: 1 },
  kpiLabel: { color: Palette.navy300, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  kpiValue: { color: Palette.white, fontSize: FontSize.md, fontWeight: '800', marginTop: 2 },

  filters: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  filter: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginHorizontal: 3,
    overflow: 'hidden',
  },

  content: { padding: Spacing.lg, paddingBottom: Spacing.huge, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.sm,
  },
  reference: { fontSize: FontSize.base, fontWeight: '800', letterSpacing: 0.5 },
  recipient: { fontSize: FontSize.xs, marginTop: 2 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm },
  detail: { fontSize: FontSize.xs, marginLeft: Spacing.sm, fontWeight: '600' },
  right: { alignItems: 'flex-end', flexDirection: 'row' },
  balance: { fontSize: FontSize.md, fontWeight: '800', marginRight: 4 },
});
