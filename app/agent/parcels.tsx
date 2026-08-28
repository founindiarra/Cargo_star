import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { SearchBar } from '@/components/cargo/search-bar';
import { EmptyState } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { isUnpriced } from '@/lib/parcel-adapter';
import { STATUS_ACTION_KEY, STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import { ALL_STATUSES, LIFECYCLE, nextStatus, type ParcelStatus } from '@/types/parcel';

type StatusFilter = ParcelStatus | 'all' | 'unpaid';

export default function AgentParcelsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { agent, visibleParcels, searchParcels, scopeLabel } = useApp();
  const params = useLocalSearchParams<{ status?: string; pending?: string }>();

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>(
    // `ALL_STATUSES` et non `LIFECYCLE` : sans « awaiting », un lien
    // ?status=awaiting venant du tableau de bord retomberait sur « tous ».
    typeof params.status === 'string' && ALL_STATUSES.includes(params.status as ParcelStatus)
      ? (params.status as ParcelStatus)
      : 'all',
  );
  /** File de travail : colis dont la PROCHAINE étape est celle demandée */
  const [pending, setPending] = useState<ParcelStatus | null>(
    typeof params.pending === 'string' && LIFECYCLE.includes(params.pending as ParcelStatus)
      ? (params.pending as ParcelStatus)
      : null,
  );

  const data = useMemo(() => {
    let base = query.trim() ? searchParcels(query) : visibleParcels;
    if (pending) base = base.filter((p) => nextStatus(p.status) === pending);
    // Comme au tableau de bord : un colis pas encore tarifé n'est pas un
    // impayé, c'est un colis dont le montant n'existe pas encore.
    if (status === 'unpaid') return base.filter((p) => p.payment.status !== 'paid' && !isUnpriced(p));
    if (status !== 'all') return base.filter((p) => p.status === status);
    return base;
  }, [visibleParcels, searchParcels, query, status, pending]);

  const filters: [StatusFilter, string][] = [
    ['all', t('all')],
    // « À recevoir » ouvre la liste : c'est la file de travail, les colis
    // annoncés que personne n'a encore constatés à l'entrepôt.
    ...ALL_STATUSES.map((s) => [s, t(STATUS_LABEL_KEY[s])] as [ParcelStatus, string]),
    ['unpaid', t('unpaidParcels')],
  ];

  const scopeCity = scopeLabel && scopeLabel !== 'all' ? agencyById(scopeLabel)?.city : null;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        back={false}
        title={t('dashParcels')}
        subtitle={`${data.length} / ${visibleParcels.length} · ${
          scopeCity ? `${t('scopeAgency')} ${scopeCity}` : t('scopeNetwork')
        }`}
        right={
          <Pressable onPress={() => router.push('/agent/batch')} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="layers-outline" size={18} color={Palette.white} />
          </Pressable>
        }>
        <SearchBar value={query} onChangeText={setQuery} onSubmit={() => {}} onDark />
      </NavyHeader>

      {/* File de travail active */}
      {pending ? (
        <Pressable
          onPress={() => setPending(null)}
          style={[styles.pendingBar, { backgroundColor: c.accentSoft }]}>
          <Ionicons name="hourglass-outline" size={14} color={c.accent} />
          <Text style={[styles.pendingText, { color: c.accent }]}>
            {t(STATUS_ACTION_KEY[pending])} · {data.length} {t('awaiting')}
          </Text>
          <Ionicons name="close-circle" size={15} color={c.accent} />
        </Pressable>
      ) : null}

      <View style={[styles.filters, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {filters.map(([key, label]) => {
            const active = status === key;
            return (
              <Text
                key={String(key)}
                suppressHighlighting
                onPress={() => setStatus(key)}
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
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {data.length ? (
          data.map((p) => (
            <ParcelCard
              key={p.id}
              parcel={p}
              onPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
            />
          ))
        ) : (
          <EmptyState
            icon="cube-outline"
            title={t('noResults')}
            subtitle={agent ? t('scopeEmptyHint') : t('noResultsSub')}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  pendingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
  },
  pendingText: { flex: 1, fontSize: FontSize.xs, fontWeight: '800', marginLeft: 6 },
  filters: { borderBottomWidth: StyleSheet.hairlineWidth },
  filterRow: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  filter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginRight: Spacing.sm,
    overflow: 'hidden',
  },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },
});
