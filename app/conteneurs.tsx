import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { StatusBadge } from '@/components/cargo/status-badge';
import { Button, Card, EmptyState, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { ApiError, parcelsApi } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { parcelFromApi } from '@/lib/parcel-adapter';
import type { Parcel, ParcelStatus } from '@/types/parcel';
import { useApp } from '@/store/app-store';

/**
 * MES CONTENEURS — CHOISIR CELUI QU'ON SUIT
 *
 * Un client qui attend plusieurs colis attend souvent plusieurs conteneurs.
 * Cet écran les lui présente ensemble : un conteneur par ligne, avec les
 * colis qui voyagent dedans, l'armateur, et les deux dates d'arrivée. Il en
 * sélectionne un, et part sur son suivi.
 *
 * ── Pourquoi regrouper par conteneur ────────────────────────────────────
 *
 * Parce que c'est ce que le client voit bouger. Deux colis dans le même
 * conteneur arrivent le même jour, par définition ; les suivre séparément
 * lui ferait ouvrir deux fois la même page de l'armateur pour la même
 * information. Le conteneur est l'unité de suivi ; le colis est l'unité de
 * facturation.
 *
 * Les colis sans conteneur sont listés à part plutôt que masqués : savoir
 * qu'un colis n'est pas encore chargé est une information, pas un vide.
 */

interface Group {
  /** Numéro de conteneur, ou null pour les colis pas encore chargés */
  container: string | null;
  carrier: string | null;
  carrierName: string | null;
  eta: string | null;
  arrivedAt: string | null;
  parcels: Parcel[];
}

type ApiShipping = {
  carrier: string | null;
  carrierName: string | null;
  containerNumber: string | null;
  eta: string | null;
  arrivedAt: string | null;
};

export default function MyContainersScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { session } = useApp();

  const [groups, setGroups] = useState<Group[]>([]);
  const [loose, setLoose] = useState<Parcel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const liste = (await parcelsApi.mine()).map(parcelFromApi);

      /*
       * Le regroupement se fait sur le numéro de conteneur. Deux colis
       * chargés dans le même conteneur partagent forcément l'armateur et
       * les dates : on prend celles du premier, et elles valent pour tous.
       */
      const parConteneur = new Map<string, Group>();
      const sansConteneur: Parcel[] = [];

      for (const colis of liste) {
        const transport = (colis as unknown as { shipping?: ApiShipping }).shipping;
        const numero = transport?.containerNumber ?? null;

        if (!numero) {
          sansConteneur.push(colis);
          continue;
        }

        const groupe = parConteneur.get(numero) ?? {
          container: numero,
          carrier: transport?.carrier ?? null,
          carrierName: transport?.carrierName ?? null,
          eta: transport?.eta ?? null,
          arrivedAt: transport?.arrivedAt ?? null,
          parcels: [],
        };

        groupe.parcels.push(colis);
        parConteneur.set(numero, groupe);
      }

      setGroups([...parConteneur.values()]);
      setLoose(sansConteneur);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('serverUnreachable'));
      setGroups([]);
      setLoose([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  React.useEffect(() => {
    void charger();
  }, [charger]);

  const invite = session.kind !== 'client' && session.kind !== 'staff';

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('myContainers')} subtitle={t('myContainersHint')} back />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {invite ? (
          <Card>
            <Text style={[styles.note, { color: c.textMuted }]}>{t('containersNeedAccount')}</Text>
            <Button
              label={t('signIn')}
              variant="accent"
              onPress={() => router.push('/(auth)/login')}
              style={{ marginTop: Spacing.lg }}
            />
          </Card>
        ) : null}

        {!invite && loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={c.primary} />
            <Text style={[styles.note, { color: c.textMuted }]}>{t('loading')}</Text>
          </View>
        ) : null}

        {!invite && !loading && error ? (
          <Card>
            <View style={styles.row}>
              <Ionicons name="alert-circle" size={16} color={c.accent} />
              <Text style={[styles.note, { color: c.text, marginLeft: Spacing.sm, flex: 1 }]}>
                {error}
              </Text>
            </View>
            <Pressable onPress={charger} hitSlop={8} style={styles.retry}>
              <Ionicons name="refresh" size={14} color={c.primary} />
              <Text style={[styles.retryText, { color: c.primary }]}>{t('retry')}</Text>
            </Pressable>
          </Card>
        ) : null}

        {!invite && !loading && !error && !groups.length && !loose.length ? (
          <EmptyState
            icon="cube-outline"
            title={t('containersEmpty')}
            subtitle={t('containersEmptyHint')}
          />
        ) : null}

        {groups.length ? (
          <>
            <SectionTitle title={t('containersToFollow')} icon="boat-outline" />

            {groups.map((groupe) => (
              <Card key={groupe.container} style={{ marginBottom: Spacing.lg }}>
                <View style={styles.head}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: c.textMuted }]}>{t('shipContainer')}</Text>
                    <Text selectable style={[styles.container, { color: c.primary }]}>
                      {groupe.container}
                    </Text>
                    <Text style={[styles.carrier, { color: c.textMuted }]}>
                      {groupe.carrierName ?? t('shipNoCarrierYet')}
                    </Text>
                  </View>
                  <Ionicons name="boat" size={22} color={c.primary} />
                </View>

                {/* Les deux dates, comme partout ailleurs dans le produit. */}
                <View style={[styles.dates, { borderTopColor: c.border }]}>
                  <View style={styles.cell}>
                    <Text style={[styles.label, { color: c.textMuted }]}>{t('shipEta')}</Text>
                    <Text style={[styles.date, { color: c.text }]}>
                      {groupe.eta ? formatDate(groupe.eta, lang) : '—'}
                    </Text>
                  </View>

                  <View style={[styles.sep, { backgroundColor: c.border }]} />

                  <View style={styles.cell}>
                    <Text style={[styles.label, { color: c.textMuted }]}>
                      {t('shipRealArrival')}
                    </Text>
                    <Text
                      style={[
                        styles.date,
                        { color: groupe.arrivedAt ? '#15803D' : c.textMuted },
                      ]}>
                      {groupe.arrivedAt ? formatDate(groupe.arrivedAt, lang) : t('shipPending')}
                    </Text>
                  </View>
                </View>

                {/* Les colis embarqués dans ce conteneur */}
                <View style={styles.parcels}>
                  {groupe.parcels.map((colis) => (
                    <Pressable
                      key={colis.id}
                      accessibilityRole="button"
                      accessibilityLabel={colis.reference}
                      onPress={() => router.push(`/parcel/${colis.id}`)}
                      style={({ pressed }) => [styles.parcel, { opacity: pressed ? 0.7 : 1 }]}>
                      <Ionicons name="cube-outline" size={13} color={c.textMuted} />
                      <Text style={[styles.parcelRef, { color: c.text }]} numberOfLines={1}>
                        {colis.reference}
                      </Text>
                      <StatusBadge status={colis.status as ParcelStatus} />
                    </Pressable>
                  ))}
                </View>

                {/*
                  « Suivre ce conteneur » : le geste que l'écran existe pour
                  offrir. Il mène au suivi du premier colis du conteneur —
                  ils partagent le même navire, donc le même suivi.
                */}
                <Button
                  label={t('followThisContainer')}
                  icon="navigate-outline"
                  variant="primary"
                  onPress={() => router.push(`/suivi/${groupe.parcels[0].id}`)}
                  style={{ marginTop: Spacing.lg }}
                />
              </Card>
            ))}
          </>
        ) : null}

        {loose.length ? (
          <>
            <SectionTitle title={t('containersPending')} icon="hourglass-outline" />
            <Card>
              <Text style={[styles.note, { color: c.textMuted, marginBottom: Spacing.md }]}>
                {t('containersPendingHint')}
              </Text>

              {loose.map((colis) => (
                <Pressable
                  key={colis.id}
                  accessibilityRole="button"
                  accessibilityLabel={colis.reference}
                  onPress={() => router.push(`/parcel/${colis.id}`)}
                  style={({ pressed }) => [styles.parcel, { opacity: pressed ? 0.7 : 1 }]}>
                  <Ionicons name="cube-outline" size={13} color={c.textMuted} />
                  <Text style={[styles.parcelRef, { color: c.text }]} numberOfLines={1}>
                    {colis.reference}
                  </Text>
                  <StatusBadge status={colis.status as ParcelStatus} />
                </Pressable>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  state: { alignItems: 'center', paddingVertical: Spacing.huge },
  note: { fontSize: FontSize.sm, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  retry: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md },
  retryText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: Spacing.xs },

  head: { flexDirection: 'row', alignItems: 'center' },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  container: { fontSize: FontSize.md, fontWeight: '800', letterSpacing: 1.5 },
  carrier: { fontSize: FontSize.xs, marginTop: 2 },

  dates: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cell: { flex: 1 },
  sep: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: Spacing.md },
  date: { fontSize: FontSize.base, fontWeight: '800' },

  parcels: { marginTop: Spacing.md },
  parcel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  parcelRef: { fontSize: FontSize.sm, fontWeight: '700', flex: 1 },
});
