import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { PaymentBadge } from '@/components/cargo/payment-badge';
import { ModeBadge, StatusBadge, StatusProgressBar } from '@/components/cargo/status-badge';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate } from '@/lib/format';
import { isUnpriced } from '@/lib/parcel-adapter';
import type { Parcel } from '@/types/parcel';

export function ParcelCard({
  parcel,
  onPress,
  onLongPress,
  selected,
  selectable = false,
}: {
  parcel: Parcel;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  selectable?: boolean;
}) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const origin = agencyById(parcel.originAgencyId);
  const destination = agencyById(parcel.destinationAgencyId);
  const photo = parcel.photos[0];

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        Shadow.sm,
        {
          backgroundColor: c.surface,
          borderColor: selected ? c.accent : c.border,
          borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          opacity: pressed ? 0.9 : 1,
        },
      ]}>
      <View style={styles.top}>
        {selectable ? (
          <View
            style={[
              styles.checkbox,
              {
                borderColor: selected ? c.accent : c.borderStrong,
                backgroundColor: selected ? c.accent : 'transparent',
              },
            ]}>
            {selected ? <Ionicons name="checkmark" size={13} color={Palette.white} /> : null}
          </View>
        ) : photo ? (
          <Image source={{ uri: photo }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: c.primarySoft }]}>
            <Ionicons name="cube-outline" size={18} color={c.primary} />
          </View>
        )}

        <View style={styles.headText}>
          <Text style={[styles.reference, { color: c.text }]} numberOfLines={1}>
            {parcel.reference}
          </Text>
          <Text style={[styles.product, { color: c.textMuted }]} numberOfLines={1}>
            {parcel.productName || parcel.description}
          </Text>
        </View>

        <View style={styles.headRight}>
          <StatusBadge status={parcel.status} />
          <View style={{ height: 5 }} />
          {/*
            Pas de pastille « non payé » sur un colis pas encore tarifé :
            rien n'est dû tant que les mesures n'ont pas été prises, et
            l'alerte serait fausse.
          */}
          {isUnpriced(parcel) ? null : <PaymentBadge status={parcel.payment.status} small />}
        </View>
      </View>

      <View style={styles.route}>
        <View style={styles.routeEnd}>
          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('from')}</Text>
          <Text style={[styles.routeCity, { color: c.text }]} numberOfLines={1}>
            {origin?.city ?? '—'}
          </Text>
        </View>
        <View style={styles.routeMiddle}>
          <View style={[styles.dot, { backgroundColor: c.primary }]} />
          <View style={[styles.line, { backgroundColor: c.border }]} />
          <Ionicons name="arrow-forward" size={12} color={c.accent} />
          <View style={[styles.line, { backgroundColor: c.border }]} />
          <View style={[styles.dot, { backgroundColor: c.accent }]} />
        </View>
        <View style={[styles.routeEnd, { alignItems: 'flex-end' }]}>
          <Text style={[styles.routeLabel, { color: c.textMuted }]}>{t('to')}</Text>
          <Text style={[styles.routeCity, { color: c.text }]} numberOfLines={1}>
            {destination?.city ?? (parcel.recipient.city || '—')}
          </Text>
        </View>
      </View>

      <StatusProgressBar status={parcel.status} preparationSkipped={parcel.preparationSkipped} />

      <View style={[styles.footer, { borderTopColor: c.border }]}>
        <ModeBadge mode={parcel.mode} />
        <View style={styles.metaRow}>
          <Ionicons name="cube-outline" size={12} color={c.textMuted} />
          <Text style={[styles.meta, { color: c.textMuted }]}>{parcel.quantity}</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="calendar-outline" size={12} color={c.textMuted} />
          <Text style={[styles.meta, { color: c.textMuted }]}>{formatDate(parcel.createdAt, lang)}</Text>
        </View>
        {/*
          Un colis annoncé par le client n'est pas encore tarifé : ses
          mesures se constatent à l'entrepôt. « 0 » se lirait « gratuit »,
          un tiret dit qu'on ne sait pas encore.
        */}
        <Text style={[styles.amount, { color: c.accent }]}>
          {isUnpriced(parcel) ? '—' : formatCurrency(parcel.pricing.total, lang, parcel.pricing.currency)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.lg, marginBottom: Spacing.md },
  top: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 40, height: 40, borderRadius: Radius.sm, marginRight: Spacing.md },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headText: { flex: 1, marginRight: Spacing.sm },
  headRight: { alignItems: 'flex-end' },
  reference: { fontSize: FontSize.base, fontWeight: '800', letterSpacing: 0.6 },
  product: { fontSize: FontSize.xs, marginTop: 2 },

  route: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.md },
  routeEnd: { flex: 1 },
  routeLabel: { fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5 },
  routeCity: { fontSize: FontSize.sm, fontWeight: '700' },
  routeMiddle: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm },
  dot: { width: 5, height: 5, borderRadius: 3 },
  line: { width: 10, height: 1.5, marginHorizontal: 3 },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginLeft: Spacing.lg },
  meta: { fontSize: FontSize.xs, marginLeft: 3, fontWeight: '600' },
  amount: { marginLeft: 'auto', fontSize: FontSize.sm, fontWeight: '800' },
});
