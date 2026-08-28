import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { Card, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { ApiError, usersApi, type ApiUser } from '@/lib/api';
import { useApp } from '@/store/app-store';
import { ROLE_PERMISSIONS, ROLE_LABEL_KEY, type Agent, type AgentPermission, type AgentRole } from '@/types/agent';

/** Libellés lisibles des permissions */
const PERMISSION_LABEL: Record<AgentPermission, string> = {
  'parcel.create': 'newParcel',
  'status.preparation': 'actionPrepare',
  'status.received': 'actionReceive',
  'status.departed': 'actionDepart',
  'status.arrived': 'actionArrive',
  'status.collected': 'actionCollect',
  'pricing.edit': 'adjustPrice',
  'payment.record': 'recordPayment',
  'tariffs.edit': 'tariffsTitle',
  'batch.apply': 'batchTitle',
  'users.view': 'usersSection',
  'scope.all': 'scopeNetwork',
} as const as Record<AgentPermission, string>;

/**
 * Compte du serveur → compte affiché par l'écran.
 *
 * Les permissions ne sont pas stockées par personne côté API Mobile : le
 * serveur attribue un rôle, et la matrice des droits vit dans
 * `types/agent.ts`. Un rôle inconnu — un ancien `supervisor` resté en base —
 * est ramené sur `agent` plutôt que d'afficher une carte vide.
 */
function toAgent(u: ApiUser): Agent {
  const role: AgentRole = u.role === 'admin' ? 'admin' : 'agent';

  return {
    id: String(u.id),
    name: u.nom_complet?.trim() || u.nom,
    email: u.email,
    accessCode: '',
    agencyId: u.agence ?? '',
    role,
    permissions: ROLE_PERMISSIONS[role],
    phone: u.telephone ?? '',
  };
}

/**
 * Gestion des utilisateurs — réservée aux comptes disposant de `users.view`.
 * Consultation des comptes du personnel, de leur rôle, de leur agence et du
 * détail de leurs permissions.
 *
 * Les comptes viennent de `api_mobile/api/auth.php?action=users`, donc de
 * MySQL. Cet écran affichait auparavant la liste fixe de `data/agents.ts` :
 * il ne parlait pas au serveur, et c'est ce qui donnait l'impression que
 * l'API de gestion des utilisateurs ne fonctionnait pas.
 */
export default function AgentUsersScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const { agent, can, parcels } = useApp();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setLoading(true);
    setError(null);
    setDetail(null);

    try {
      // Seuls les comptes du personnel : les clients de l'application ne
      // sont pas administrés depuis cet écran.
      const [administrateurs, operationnels] = await Promise.all([
        usersApi.list({ role: 'admin' }),
        usersApi.list({ role: 'agent' }),
      ]);

      setAgents([...administrateurs.users, ...operationnels.users].map(toAgent));
    } catch (e) {
      // Une panne réseau et un refus du serveur n'appellent pas la même
      // réaction : la première se réessaie, la seconde se corrige.
      if (e instanceof ApiError) {
        setError(e.offline ? t('serverUnreachable') : e.message);
        setDetail(e.technical);
      } else {
        setError(t('serverUnreachable'));
      }
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  /**
   * Rechargé chaque fois qu'on revient sur l'écran, et pas seulement au
   * premier affichage : les onglets restent montés, et une liste chargée
   * une fois pour toutes finirait par ne plus correspondre à la base.
   */
  useFocusEffect(
    useCallback(() => {
      if (can('users.view')) void charger();
    }, [can, charger]),
  );

  if (!can('users.view')) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('usersSection')} back />
        <Card style={{ margin: Spacing.xl }}>
          <View style={styles.lockRow}>
            <Ionicons name="lock-closed" size={16} color={c.accent} />
            <Text style={[styles.lockText, { color: c.text }]}>{t('noPermission')}</Text>
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('usersSection')} subtitle={t('usersSub')} back />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={c.primary} />
            <Text style={[styles.stateText, { color: c.textMuted }]}>{t('loading')}</Text>
          </View>
        ) : null}

        {!loading && error ? (
          <Card>
            <View style={styles.lockRow}>
              <Ionicons name="alert-circle" size={16} color={c.accent} />
              <Text style={[styles.lockText, { color: c.text }]}>{error}</Text>
            </View>
            {detail ? (
              <Text selectable style={[styles.detail, { color: c.textMuted, borderColor: c.border }]}>
                {detail}
              </Text>
            ) : null}
            <Pressable onPress={charger} hitSlop={8} style={styles.retry}>
              <Ionicons name="refresh" size={14} color={c.primary} />
              <Text style={[styles.retryText, { color: c.primary }]}>{t('retry')}</Text>
            </Pressable>
          </Card>
        ) : null}

        {!loading && !error && agents.length === 0 ? (
          <Card>
            <Text style={[styles.stateText, { color: c.textMuted }]}>{t('usersEmpty')}</Text>
          </Card>
        ) : null}

        {agents.map((a) => {
          const agency = agencyById(a.agencyId);
          const scoped = a.permissions.includes('scope.all')
            ? parcels.length
            : parcels.filter(
                (p) => p.originAgencyId === a.agencyId || p.destinationAgencyId === a.agencyId,
              ).length;
          const isMe = a.id === agent?.id;

          return (
            <View key={a.id} style={{ marginBottom: Spacing.lg }}>
              <SectionTitle title={a.name} icon="person-circle-outline" />
              <Card>
                <View style={styles.head}>
                  <View style={[styles.avatar, { backgroundColor: isMe ? c.accent : c.primary }]}>
                    <Text style={styles.avatarText}>{a.name.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: Spacing.md }}>
                    <Text style={[styles.role, { color: c.text }]}>
                      {t(ROLE_LABEL_KEY[a.role])}
                      {isMe ? ` · ${t('youLabel')}` : ''}
                    </Text>
                    <Text style={[styles.meta, { color: c.textMuted }]} numberOfLines={1}>
                      {agency ? `${agency.city}, ${agency.country}` : '—'}
                    </Text>
                    <Text style={[styles.meta, { color: c.textMuted }]} numberOfLines={1}>
                      {a.email}
                    </Text>
                  </View>
                  <View style={styles.scopeBox}>
                    <Text style={[styles.scopeValue, { color: c.primary }]}>{scoped}</Text>
                    <Text style={[styles.scopeLabel, { color: c.textMuted }]}>
                      {t('parcelsSection').toLowerCase()}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.permTitle, { color: c.textMuted }]}>
                  {t('permissionsLabel')} ({a.permissions.length})
                </Text>
                <View style={styles.perms}>
                  {a.permissions.map((p) => (
                    <View key={p} style={[styles.perm, { backgroundColor: c.surfaceAlt }]}>
                      <Ionicons name="checkmark" size={10} color={c.primary} />
                      <Text style={[styles.permLabel, { color: c.text }]} numberOfLines={1}>
                        {t(PERMISSION_LABEL[p] as 'newParcel')}
                      </Text>
                    </View>
                  ))}
                </View>

                <Text style={[styles.scopeNote, { color: c.textMuted }]}>
                  {a.permissions.includes('scope.all') ? t('scopeNetworkNote') : t('scopeAgencyNote')}
                </Text>
              </Card>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  lockRow: { flexDirection: 'row', alignItems: 'center' },
  lockText: { fontSize: FontSize.base, fontWeight: '600', marginLeft: Spacing.sm },

  state: { alignItems: 'center', paddingVertical: Spacing.huge },
  stateText: { fontSize: FontSize.sm, marginTop: Spacing.sm, textAlign: 'center' },
  detail: {
    fontSize: FontSize.xs,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  retry: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md },
  retryText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: Spacing.xs },

  head: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.lg },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: Palette.white, fontSize: FontSize.md, fontWeight: '800' },
  role: { fontSize: FontSize.base, fontWeight: '800' },
  meta: { fontSize: FontSize.xs, marginTop: 1 },
  scopeBox: { alignItems: 'center' },
  scopeValue: { fontSize: FontSize.lg, fontWeight: '800' },
  scopeLabel: { fontSize: 9 },

  permTitle: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
  },
  perms: { flexDirection: 'row', flexWrap: 'wrap' },
  perm: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  permLabel: { fontSize: 10, fontWeight: '700', marginLeft: 3 },
  scopeNote: { fontSize: 10, marginTop: Spacing.md, fontStyle: 'italic', lineHeight: 15 },
});
