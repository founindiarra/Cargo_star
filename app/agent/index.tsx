import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import { isUnpriced } from '@/lib/parcel-adapter';
import { STATUS_ACTION_KEY, STATUS_COLOR, STATUS_ICON, STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import { ALL_STATUSES, nextStatus, type ParcelStatus } from '@/types/parcel';
import { ROLE_LABEL_KEY, type AgentPermission } from '@/types/agent';

/** Étapes proposées en file de travail, dans l'ordre d'exploitation */
const QUEUES: ParcelStatus[] = ['received', 'departed', 'arrived', 'collected'];

export default function AgentDashboardScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { agent, visibleParcels, scopeLabel, can } = useApp();

  const agency = agencyById(agent?.agencyId);

  const stats = useMemo(() => {
    // `ALL_STATUSES` : « À recevoir » doit avoir sa case même à zéro,
    // sinon le compteur serait `undefined` et la cellule afficherait un
    // vide là où on attend un chiffre.
    const byStatus = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<ParcelStatus, number>;
    let unpaid = 0;
    let outstanding = 0;
    for (const p of visibleParcels) {
      byStatus[p.status] += 1;

      // Un colis pas encore tarifé ne doit rien : ses mesures seront prises
      // à l'entrepôt. Le compter parmi les impayés gonflerait l'alerte avec
      // des colis dont personne n'attend le règlement.
      if (p.payment.status !== 'paid' && !isUnpriced(p)) {
        unpaid += 1;
        outstanding += p.payment.balance;
      }
    }
    return { byStatus, unpaid, outstanding, total: visibleParcels.length };
  }, [visibleParcels]);

  /** Nombre de colis en attente de chaque étape, dans le périmètre de l'agent */
  const queues = useMemo(
    () =>
      QUEUES.map((step) => ({
        step,
        count: visibleParcels.filter((p) => nextStatus(p.status) === step).length,
        allowed: can(`status.${step}` as AgentPermission),
      })),
    [visibleParcels, can],
  );

  const recent = useMemo(
    () => [...visibleParcels].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3),
    [visibleParcels],
  );

  if (!agent) return null;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        title={t('dashboard')}
        subtitle={`${agent.name} · ${t(ROLE_LABEL_KEY[agent.role])}`}
        backHref="/(tabs)">
        <View style={styles.headerRow}>
          <View style={styles.headerChip}>
            <Ionicons name="business-outline" size={12} color={Palette.white} />
            <Text style={styles.headerChipText} numberOfLines={1}>
              {scopeLabel === 'all' ? t('scopeNetwork') : agency ? `${agency.city}, ${agency.country}` : ''}
            </Text>
          </View>
          <Text style={styles.headerOutstanding}>{formatCurrency(stats.outstanding, lang)}</Text>
        </View>
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Accès rapides */}
        <View style={styles.actions}>
          <Action icon="qr-code-outline" label={t('dashScan')} accent onPress={() => router.push('/agent/scan')} />
          <Action icon="grid-outline" label={t('packingBoard')} onPress={() => router.push('/agent/table')} />
          <Action
            icon="add-circle-outline"
            label={t('dashNew')}
            disabled={!can('parcel.create')}
            onPress={() => router.push('/agent/new')}
          />
          <Action
            icon="layers-outline"
            label={t('dashBatch')}
            disabled={!can('batch.apply')}
            onPress={() => router.push('/agent/batch')}
          />
        </View>

        {/* Files de travail — ce qui attend une action de l'agent */}
        <SectionTitle title={t('workQueues')} icon="hourglass-outline" />
        <View style={styles.queues}>
          {queues.map(({ step, count, allowed }) => {
            const color = STATUS_COLOR[step];
            return (
              <Pressable
                key={step}
                disabled={!allowed}
                onPress={() => router.push({ pathname: '/agent/parcels', params: { pending: step } })}
                style={({ pressed }) => [
                  styles.queue,
                  Shadow.sm,
                  {
                    backgroundColor: c.surface,
                    borderColor: allowed ? c.border : c.border,
                    opacity: allowed ? (pressed ? 0.85 : 1) : 0.45,
                  },
                ]}>
                <View style={[styles.queueIcon, { backgroundColor: color.bg }]}>
                  <Ionicons
                    name={allowed ? STATUS_ICON[step] : 'lock-closed-outline'}
                    size={16}
                    color={color.fg}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.queueLabel, { color: c.text }]} numberOfLines={1}>
                    {t(STATUS_ACTION_KEY[step])}
                  </Text>
                  <Text style={[styles.queueHint, { color: c.textMuted }]} numberOfLines={1}>
                    {count} {t('awaiting')}
                  </Text>
                </View>
                <Text style={[styles.queueCount, { color: count > 0 ? c.accent : c.textMuted }]}>{count}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Répartition par étape */}
        <SectionTitle title={t('dashOverview')} icon="stats-chart-outline" />
        <View style={[styles.statusGrid, { backgroundColor: c.surface, borderColor: c.border }]}>
          {ALL_STATUSES.map((status, i) => {
            const color = STATUS_COLOR[status];
            return (
              <Pressable
                key={status}
                onPress={() => router.push({ pathname: '/agent/parcels', params: { status } })}
                style={({ pressed }) => [
                  styles.statusCell,
                  {
                    borderRightWidth: i === ALL_STATUSES.length - 1 ? 0 : StyleSheet.hairlineWidth,
                    borderRightColor: c.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                <View style={[styles.statusDot, { backgroundColor: color.bg }]}>
                  <Text style={[styles.statusCount, { color: color.fg }]}>{stats.byStatus[status]}</Text>
                </View>
                <Text style={[styles.statusLabel, { color: c.textMuted }]} numberOfLines={2}>
                  {t(STATUS_LABEL_KEY[status])}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.kpiRow}>
          <Kpi label={t('totalParcels')} value={String(stats.total)} icon="cube-outline" />
          <Kpi label={t('unpaidParcels')} value={String(stats.unpaid)} icon="alert-circle-outline" danger />
        </View>

        {/* Derniers colis */}
        <SectionTitle
          title={t('dashParcels')}
          icon="time-outline"
          action={t('seeAll')}
          onAction={() => router.push('/agent/parcels')}
        />
        {recent.map((p) => (
          <ParcelCard
            key={p.id}
            parcel={p}
            onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  accent = false,
  disabled = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  accent?: boolean;
  disabled?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.action,
        Shadow.sm,
        {
          backgroundColor: accent ? c.accent : c.surface,
          borderColor: accent ? c.accent : c.border,
          opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
        },
      ]}>
      <Ionicons name={icon} size={22} color={accent ? Palette.white : c.primary} />
      <Text style={[styles.actionLabel, { color: accent ? Palette.white : c.text }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function Kpi({
  label,
  value,
  icon,
  danger = false,
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  danger?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={[styles.kpi, Shadow.sm, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Ionicons name={icon} size={16} color={danger ? c.accent : c.primary} />
      <Text style={[styles.kpiValue, { color: danger ? c.accent : c.text }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: c.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    flexShrink: 1,
  },
  headerChipText: { color: Palette.white, fontSize: FontSize.xs, fontWeight: '700', marginLeft: 5 },
  headerOutstanding: { color: Palette.red300, fontSize: FontSize.md, fontWeight: '800', marginLeft: Spacing.sm },

  actions: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -Spacing.xs, marginBottom: Spacing.xl },
  action: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    margin: '1%',
  },
  actionLabel: { fontSize: FontSize.xs, fontWeight: '800', marginTop: 6, textAlign: 'center' },

  queues: { marginBottom: Spacing.xl },
  queue: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.sm,
  },
  queueIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  queueLabel: { fontSize: FontSize.sm, fontWeight: '700' },
  queueHint: { fontSize: FontSize.xs, marginTop: 1 },
  queueCount: { fontSize: FontSize.lg, fontWeight: '800' },

  statusGrid: {
    flexDirection: 'row',
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
  },
  statusCell: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statusDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  statusCount: { fontSize: FontSize.base, fontWeight: '800' },
  statusLabel: { fontSize: 9, textAlign: 'center', fontWeight: '600' },

  kpiRow: { flexDirection: 'row', marginHorizontal: -Spacing.xs, marginBottom: Spacing.xxl },
  kpi: {
    flex: 1,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    marginHorizontal: Spacing.xs,
  },
  kpiValue: { fontSize: FontSize.xl, fontWeight: '800', marginTop: 4 },
  kpiLabel: { fontSize: FontSize.xs, marginTop: 1 },
});
