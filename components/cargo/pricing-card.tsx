import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/cargo/ui';
import { FontSize, Palette, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import type { Pricing } from '@/types/parcel';

/**
 * Décomposition du montant : règle de calcul appliquée, tarif unitaire,
 * frais, remise et éventuel prix imposé — de façon à ce que le client
 * comme l'agence comprennent comment le total a été obtenu.
 */
export function PricingCard({ pricing }: { pricing: Pricing }) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const unitSuffix = pricing.unit === 'kg' ? t('perKg') : t('perCbm');
  const measureLabel = pricing.unit === 'kg' ? t('weight') : t('volume');
  const unitText = pricing.unit === 'kg' ? 'kg' : 'CBM';

  return (
    <Card>
      <View style={[styles.rule, { backgroundColor: c.surfaceAlt }]}>
        <Ionicons name="calculator-outline" size={14} color={c.primary} />
        <Text style={[styles.ruleText, { color: c.textMuted }]}>
          {pricing.unit === 'kg' ? t('pricingRuleAir') : t('pricingRuleSea')}
        </Text>
      </View>

      <Line
        label={`${t('pricingBase')} — ${formatNumber(pricing.measure, lang, 2)} ${unitText} × ${formatCurrency(
          pricing.unitRate,
          lang,
        )} ${unitSuffix}`}
        value={formatCurrency(pricing.baseAmount, lang, pricing.currency)}
      />

      {pricing.handlingFee > 0 ? (
        <Line label={t('pricingHandling')} value={formatCurrency(pricing.handlingFee, lang, pricing.currency)} />
      ) : null}

      {pricing.discountAmount > 0 ? (
        <Line
          label={`${t('pricingDiscount')} ${pricing.discountPercent}%${
            pricing.discountReason ? ` — ${pricing.discountReason}` : ''
          }`}
          value={`−${formatCurrency(pricing.discountAmount, lang, pricing.currency)}`}
          color={Palette.red}
        />
      ) : null}

      {pricing.manualTotal !== undefined ? (
        <>
          <Line
            label={t('pricingComputed')}
            value={formatCurrency(pricing.computedTotal, lang, pricing.currency)}
            muted
          />
          <Line
            label={`${t('pricingManual')}${pricing.manualReason ? ` — ${pricing.manualReason}` : ''}${
              pricing.manualBy ? ` (${pricing.manualBy})` : ''
            }`}
            value={formatCurrency(pricing.manualTotal, lang, pricing.currency)}
          />
        </>
      ) : null}

      <View style={[styles.totalRow, { borderTopColor: c.borderStrong }]}>
        <Text style={[styles.totalLabel, { color: c.text }]}>{t('pricingTotal')}</Text>
        <Text style={[styles.totalValue, { color: c.accent }]}>
          {formatCurrency(pricing.total, lang, pricing.currency)}
        </Text>
      </View>

      <Text style={[styles.footnote, { color: c.textMuted }]}>
        {t('tariffRevisionLabel', { n: pricing.tariffRevision })} · {t('computedOn')}{' '}
        {formatDate(pricing.computedAt, lang)}
        {pricing.computedBy ? ` · ${pricing.computedBy}` : ''}
      </Text>
      <Text style={[styles.footnote, { color: c.textMuted }]}>
        {measureLabel} : {formatNumber(pricing.measure, lang, 2)} {unitText}
      </Text>
    </Card>
  );
}

function Line({
  label,
  value,
  color,
  muted = false,
}: {
  label: string;
  value: string;
  color?: string;
  muted?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, { color: muted ? c.textMuted : c.text }]}>{label}</Text>
      <Text style={[styles.lineValue, { color: color ?? (muted ? c.textMuted : c.text) }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm + 2,
    borderRadius: 6,
    marginBottom: Spacing.md,
  },
  ruleText: { fontSize: FontSize.xs, marginLeft: 6, flex: 1, fontStyle: 'italic' },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  lineLabel: { fontSize: FontSize.sm, flex: 1, marginRight: Spacing.md, lineHeight: 19 },
  lineValue: { fontSize: FontSize.sm, fontWeight: '700' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 2,
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
  },
  totalLabel: { fontSize: FontSize.base, fontWeight: '800' },
  totalValue: { fontSize: FontSize.lg, fontWeight: '800' },
  footnote: { fontSize: 10, marginTop: Spacing.sm, fontStyle: 'italic' },
});
