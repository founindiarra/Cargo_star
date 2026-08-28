import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { PackingItem } from '@/types/shipment';

const COL = {
  lot: 118,
  bl: 152,
  goods: 190,
  qty: 62,
  unit: 66,
  cbm: 104,
  amount: 108,
} as const;

const ROW_HEIGHT = 60;

/**
 * Tableau de colisage / manifeste.
 * Première colonne figée (n° de balle) + défilement horizontal sur le reste,
 * pour absorber les données multi-colonnes bilingues Chinois / Français.
 */
export function PackingTable({
  items,
  totals,
}: {
  items: PackingItem[];
  totals: { packages: number; cbm: number; amount: number };
}) {
  const c = useTheme();
  const { t, L, lang } = useI18n();
  /** Langue secondaire affichée sous le libellé principal */
  const secondary = lang === 'zh' ? 'fr' : 'zh';

  const headerStyle = [styles.headerCell, { color: Palette.white }];

  return (
    <View>
      <View style={styles.hintRow}>
        <Ionicons name="swap-horizontal" size={13} color={c.textMuted} />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('swipeHint')}</Text>
      </View>

      <View style={[styles.frame, { borderColor: c.border, backgroundColor: c.surface }]}>
        <View style={styles.split}>
          {/* ---- Colonne figée ---- */}
          <View style={[styles.frozen, { borderRightColor: c.borderStrong }]}>
            <View style={[styles.headerRow, { backgroundColor: c.primary, width: COL.lot }]}>
              <Text style={[headerStyle, { width: COL.lot }]} numberOfLines={2}>
                {t('colLot')}
              </Text>
            </View>
            {items.map((item, i) => (
              <View
                key={item.lotNumber}
                style={[
                  styles.bodyRow,
                  {
                    width: COL.lot,
                    backgroundColor: i % 2 ? c.surfaceAlt : c.surface,
                    borderBottomColor: c.border,
                  },
                ]}>
                <Text style={[styles.lotText, { color: c.text }]} numberOfLines={2}>
                  {item.lotNumber}
                </Text>
              </View>
            ))}
            <View style={[styles.totalRow, { width: COL.lot, backgroundColor: c.primarySoft }]}>
              <Text style={[styles.totalLabel, { color: c.primary }]}>{t('totals')}</Text>
            </View>
          </View>

          {/* ---- Colonnes défilantes ---- */}
          <ScrollView horizontal showsHorizontalScrollIndicator bounces={false}>
            <View>
              <View style={[styles.headerRow, { backgroundColor: c.primary }]}>
                <Text style={[headerStyle, { width: COL.bl }]} numberOfLines={2}>{t('colBl')}</Text>
                <Text style={[headerStyle, { width: COL.goods }]} numberOfLines={2}>{t('colGoods')}</Text>
                <Text style={[headerStyle, { width: COL.qty, textAlign: 'right' }]} numberOfLines={2}>{t('colQty')}</Text>
                <Text style={[headerStyle, { width: COL.unit }]} numberOfLines={2}>{t('colUnit')}</Text>
                <Text style={[headerStyle, { width: COL.cbm, textAlign: 'right' }]} numberOfLines={2}>{t('colCbm')}</Text>
                <Text style={[headerStyle, { width: COL.amount, textAlign: 'right' }]} numberOfLines={2}>{t('colAmount')}</Text>
              </View>

              {items.map((item, i) => (
                <View
                  key={item.lotNumber}
                  style={[
                    styles.bodyRow,
                    { backgroundColor: i % 2 ? c.surfaceAlt : c.surface, borderBottomColor: c.border },
                  ]}>
                  <Text style={[styles.cell, { width: COL.bl, color: c.textMuted }]} numberOfLines={2}>
                    {item.billOfLading}
                  </Text>
                  <View style={{ width: COL.goods, paddingRight: Spacing.sm }}>
                    <Text style={[styles.cell, { color: c.text, width: undefined }]} numberOfLines={1}>
                      {L(item.goods)}
                    </Text>
                    <Text style={[styles.cellSecondary, { color: c.textMuted }]} numberOfLines={1}>
                      {item.goods[secondary]}
                    </Text>
                  </View>
                  <Text style={[styles.cell, styles.num, { width: COL.qty, color: c.text }]}>
                    {formatNumber(item.quantity, lang)}
                  </Text>
                  <Text style={[styles.cell, { width: COL.unit, color: c.textMuted }]}>{item.unit}</Text>
                  <Text style={[styles.cell, styles.num, { width: COL.cbm, color: c.text }]}>
                    {formatNumber(item.cbm, lang, 2)}
                  </Text>
                  <Text style={[styles.cell, styles.num, { width: COL.amount, color: c.accent, fontWeight: '700' }]}>
                    {formatCurrency(item.amount, lang)}
                  </Text>
                </View>
              ))}

              <View style={[styles.totalRow, { backgroundColor: c.primarySoft }]}>
                <View style={{ width: COL.bl }} />
                <View style={{ width: COL.goods }} />
                <Text style={[styles.cell, styles.num, { width: COL.qty, color: c.primary, fontWeight: '800' }]}>
                  {formatNumber(totals.packages, lang)}
                </Text>
                <View style={{ width: COL.unit }} />
                <Text style={[styles.cell, styles.num, { width: COL.cbm, color: c.primary, fontWeight: '800' }]}>
                  {formatNumber(totals.cbm, lang, 2)}
                </Text>
                <Text style={[styles.cell, styles.num, { width: COL.amount, color: c.accent, fontWeight: '800' }]}>
                  {formatCurrency(totals.amount, lang)}
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hintRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  hint: { fontSize: FontSize.xs, marginLeft: 5, fontStyle: 'italic' },
  frame: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  split: { flexDirection: 'row' },
  frozen: { borderRightWidth: StyleSheet.hairlineWidth },
  headerRow: { flexDirection: 'row', alignItems: 'center', height: 46 },
  headerCell: {
    fontSize: FontSize.xs,
    fontWeight: '800',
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
  cell: { fontSize: FontSize.sm, paddingHorizontal: Spacing.sm, fontWeight: '500' },
  cellSecondary: { fontSize: FontSize.xs, paddingHorizontal: Spacing.sm, marginTop: 1 },
  num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  lotText: { fontSize: FontSize.sm, fontWeight: '700', paddingHorizontal: Spacing.sm },
  totalRow: { flexDirection: 'row', alignItems: 'center', height: 48 },
  totalLabel: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.sm,
  },
});
