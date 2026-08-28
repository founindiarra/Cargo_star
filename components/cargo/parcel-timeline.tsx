import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDate, formatDateTime } from '@/lib/format';
import { STATUS_HINT_KEY, STATUS_ICON, STATUS_LABEL_KEY } from '@/lib/status';
import type { ApiShipping } from '@/lib/api';
import type { Parcel, ParcelStatus } from '@/types/parcel';
import { lifecycleFor } from '@/types/parcel';

/**
 * Historique complet du colis : les cinq étapes du cycle de vie, celles déjà
 * franchies avec leur date et l'agent qui les a enregistrées, les suivantes
 * en attente.
 *
 * ── Les deux dates d'arrivée ────────────────────────────────────────────
 *
 * Sous l'étape « Arrivée », et uniquement sous celle-là, la frise porte deux
 * dates au lieu d'une : celle que l'armateur annonce, et celle qu'on
 * constate. C'est là qu'on les cherche — dans le suivi, à l'étape concernée
 * — plutôt que dans une carte séparée plus bas dans l'écran.
 *
 * Elles ne sont jamais fondues en une seule : celle qui est annoncée bouge
 * au gré des retards, celle qui est constatée ne bouge plus. N'en garder
 * qu'une reviendrait à effacer le retard.
 */
export function ParcelTimeline({
  parcel,
  shipping,
}: {
  parcel: Parcel;
  /** Volet maritime, quand il est connu : porte les deux dates d'arrivée */
  shipping?: ApiShipping | null;
}) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const cycle = lifecycleFor(parcel.preparationSkipped, parcel.declaredByClient ?? false);
  const eventByStatus = new Map(parcel.events.map((e) => [e.status, e]));

  return (
    <View>
      {parcel.preparationSkipped ? (
        <View style={[styles.skipNote, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
          <Ionicons name="information-circle-outline" size={14} color={c.textMuted} />
          <Text style={[styles.skipText, { color: c.textMuted }]}>{t('preparationSkipped')}</Text>
        </View>
      ) : null}

      {cycle.map((status: ParcelStatus, index) => {
        const event = eventByStatus.get(status);
        const done = !!event;
        const isCurrent = status === parcel.status;
        const isLast = index === cycle.length - 1;
        const agency = event ? agencyById(event.agencyId) : undefined;
        const bubbleBg = isCurrent ? c.accent : done ? c.primary : c.surfaceAlt;

        return (
          <View key={status} style={styles.row}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor: bubbleBg,
                    borderColor: isCurrent ? c.accentSoft : 'transparent',
                    borderWidth: isCurrent ? 4 : 0,
                  },
                ]}>
                <Ionicons name={STATUS_ICON[status]} size={15} color={done ? Palette.white : c.textMuted} />
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.connector,
                    { backgroundColor: done && eventByStatus.has(cycle[index + 1]) ? c.primary : c.border },
                  ]}
                />
              ) : null}
            </View>

            <View style={[styles.content, isLast && { paddingBottom: 0 }]}>
              <View style={styles.headerRow}>
                <Text
                  style={[
                    styles.title,
                    { color: done ? c.text : c.textMuted },
                    isCurrent && { color: c.accent },
                  ]}>
                  {t(STATUS_LABEL_KEY[status])}
                </Text>
                <Text style={[styles.date, { color: done ? c.text : c.textMuted }]}>
                  {event ? formatDate(event.date, lang) : t('pending')}
                </Text>
              </View>

              <Text style={[styles.hint, { color: c.textMuted }]}>{t(STATUS_HINT_KEY[status])}</Text>

              {event ? (
                <View style={styles.metaWrap}>
                  {agency ? (
                    <Meta icon="business-outline" text={`${agency.city}, ${agency.country}`} />
                  ) : null}
                  {event.agentName ? (
                    <Meta icon="person-outline" text={`${t('recordedBy')} ${event.agentName}`} />
                  ) : null}
                  {event.scheduledDeparture ? (
                    <Meta
                      icon="calendar-outline"
                      text={`${t('scheduledDeparture')} : ${formatDate(event.scheduledDeparture, lang)}`}
                    />
                  ) : null}
                  {event.note ? <Meta icon="chatbox-outline" text={event.note} /> : null}
                  <View style={styles.tagRow}>
                    {event.viaScan ? <Tag label={t('viaScan')} icon="qr-code-outline" /> : null}
                    {event.viaBatch ? <Tag label={t('viaBatch')} icon="layers-outline" /> : null}
                  </View>
                  <Text style={[styles.recorded, { color: c.textMuted }]}>
                    {formatDateTime(event.recordedAt, lang)}
                  </Text>
                </View>
              ) : null}

              {/*
                Les deux dates du bateau, juste sous l'étape « Arrivée ».
                Elles s'affichent dès qu'une date annoncée existe — donc
                avant l'arrivée, quand elles sont le plus utiles.
              */}
              {status === 'arrived' && (shipping?.eta || shipping?.arrivedAt) ? (
                <ArrivalDates shipping={shipping} />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Les deux dates d'arrivée, encartées sous l'étape « Arrivée ».
 *
 * L'écart n'est calculé qu'une fois le bateau arrivé : tant qu'il navigue,
 * un retard supposé n'est pas un retard.
 */
function ArrivalDates({ shipping }: { shipping: ApiShipping }) {
  const c = useTheme();
  const { t, lang } = useI18n();

  const annonce = shipping.eta;
  const reelle = shipping.arrivedAt;

  const ecart = (() => {
    if (!annonce || !reelle) return null;

    const a = new Date(annonce).getTime();
    const r = new Date(reelle).getTime();
    if (Number.isNaN(a) || Number.isNaN(r)) return null;

    return Math.round((r - a) / 86_400_000);
  })();

  return (
    <View
      accessibilityLabel={t('shipArrivalDates')}
      style={[styles.arrival, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      <View style={styles.arrivalRow}>
        <View style={styles.arrivalCell}>
          <Text style={[styles.arrivalLabel, { color: c.textMuted }]}>{t('shipEta')}</Text>
          <Text style={[styles.arrivalValue, { color: c.text }]}>
            {annonce ? formatDate(annonce, lang) : '—'}
          </Text>
        </View>

        <View style={[styles.arrivalSep, { backgroundColor: c.border }]} />

        <View style={styles.arrivalCell}>
          <Text style={[styles.arrivalLabel, { color: c.textMuted }]}>{t('shipRealArrival')}</Text>
          <Text style={[styles.arrivalValue, { color: reelle ? '#15803D' : c.textMuted }]}>
            {reelle ? formatDate(reelle, lang) : t('shipPending')}
          </Text>
        </View>
      </View>

      {ecart !== null ? (
        <Text style={[styles.arrivalEcart, { color: ecart > 0 ? c.accent : '#15803D' }]}>
          {ecart > 0 ? t('shipDelayed').replace('{days}', String(ecart)) : t('shipOnTime')}
        </Text>
      ) : null}
    </View>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useTheme();
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={12} color={c.textMuted} />
      <Text style={[styles.metaText, { color: c.textMuted }]}>{text}</Text>
    </View>
  );
}

function Tag({ label, icon }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  const c = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: c.primarySoft }]}>
      <Ionicons name={icon} size={10} color={c.primary} />
      <Text style={[styles.tagText, { color: c.primary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  skipNote: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.lg,
  },
  skipText: { fontSize: FontSize.xs, marginLeft: 6, flex: 1, lineHeight: 16 },

  row: { flexDirection: 'row' },
  rail: { width: 34, alignItems: 'center' },
  bubble: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  connector: { width: 2, flex: 1, minHeight: 22, marginVertical: 2 },
  content: { flex: 1, paddingLeft: Spacing.md, paddingBottom: Spacing.xl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: FontSize.base, fontWeight: '700', flexShrink: 1 },
  date: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: Spacing.sm },
  hint: { fontSize: FontSize.xs, marginTop: 2, lineHeight: 16 },

  arrival: {
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  arrivalRow: { flexDirection: 'row', alignItems: 'flex-start' },
  arrivalCell: { flex: 1 },
  arrivalSep: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: Spacing.md },
  arrivalLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  arrivalValue: { fontSize: FontSize.sm, fontWeight: '800' },
  arrivalEcart: { fontSize: FontSize.xs, fontWeight: '700', marginTop: Spacing.sm },

  metaWrap: { marginTop: Spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  metaText: { fontSize: FontSize.xs, marginLeft: 5, flex: 1 },
  tagRow: { flexDirection: 'row', marginTop: Spacing.sm },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    marginRight: Spacing.xs,
  },
  tagText: { fontSize: 9, fontWeight: '700', marginLeft: 3 },
  recorded: { fontSize: 9, marginTop: 5, fontStyle: 'italic' },
});
