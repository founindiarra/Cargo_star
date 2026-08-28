import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import type { Payment, PaymentStatus } from '@/types/parcel';

const STYLE: Record<PaymentStatus, { fg: string; bg: string; border: string; icon: string }> = {
  paid: { fg: '#15803D', bg: Palette.green100, border: '#15803D', icon: 'checkmark-circle' },
  partial: { fg: '#B45309', bg: Palette.amber100, border: '#B45309', icon: 'time' },
  unpaid: { fg: Palette.red700, bg: Palette.red100, border: Palette.red, icon: 'alert-circle' },
};

const LABEL_KEY = {
  paid: 'paymentPaid',
  partial: 'paymentPartial',
  unpaid: 'paymentUnpaid',
} as const;

/** Pastille compacte — listes et cartes */
export function PaymentBadge({ status, small = false }: { status: PaymentStatus; small?: boolean }) {
  const { t } = useI18n();
  const s = STYLE[status];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: s.bg, borderColor: s.border },
        small && { paddingHorizontal: Spacing.sm, paddingVertical: 2 },
      ]}>
      <Ionicons
        name={s.icon as React.ComponentProps<typeof Ionicons>['name']}
        size={small ? 10 : 12}
        color={s.fg}
      />
      <Text style={[styles.label, { color: s.fg, fontSize: small ? 9 : FontSize.xs }]}>
        {t(LABEL_KEY[status])}
      </Text>
    </View>
  );
}

/** Encart complet — montant dû, payé, reste à payer */
export function PaymentSummary({ payment }: { payment: Payment }) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const s = STYLE[payment.status];

  return (
    <View style={[styles.summary, { borderColor: s.border, backgroundColor: c.surface }]}>
      <View style={[styles.stamp, { backgroundColor: s.bg }]}>
        <Ionicons
          name={s.icon as React.ComponentProps<typeof Ionicons>['name']}
          size={16}
          color={s.fg}
        />
        <Text style={[styles.stampText, { color: s.fg }]}>{t(LABEL_KEY[payment.status])}</Text>
      </View>

      <View style={styles.rows}>
        <Row label={t('amountDue')} value={formatCurrency(payment.total, lang)} color={c.text} />
        <Row
          label={t('amountPaid')}
          value={formatCurrency(payment.paidAmount, lang)}
          color={payment.paidAmount > 0 ? '#15803D' : c.textMuted}
        />
        <Row
          label={t('amountBalance')}
          value={formatCurrency(payment.balance, lang)}
          color={payment.balance > 0 ? Palette.red : '#15803D'}
          bold
        />
      </View>
    </View>
  );
}

function Row({
  label,
  value,
  color,
  bold = false,
}: {
  label: string;
  value: string;
  color: string;
  bold?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color, fontWeight: bold ? '800' : '700' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  label: { fontWeight: '800', letterSpacing: 0.6, marginLeft: 4 },

  summary: { borderWidth: 2, borderRadius: Radius.lg, padding: Spacing.lg },
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    marginBottom: Spacing.md,
  },
  stampText: { fontWeight: '800', fontSize: FontSize.sm, letterSpacing: 1.4, marginLeft: 5 },
  rows: {},
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rowLabel: { fontSize: FontSize.sm },
  rowValue: { fontSize: FontSize.base },
});
