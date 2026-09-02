import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { Button, Card, EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import type { ApiClaim, ClaimStatus } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useApp } from '@/store/app-store';

/**
 * MES RÉCLAMATIONS
 *
 * Un client dont le carton arrive ouvert appelle l'agence. Ce qu'il dit vit
 * dans la mémoire de la personne qui a décroché : s'il rappelle le
 * lendemain, il recommence ; si cette personne est en congé, il recommence
 * aussi.
 *
 * Écrire la réclamation change trois choses, et rien d'autre : elle est
 * horodatée avec ses mots, elle a un état qu'il consulte sans rappeler, et
 * elle se compte — ce qui rend visible ce qui se répète.
 *
 * Cet écran est donc d'abord une LISTE D'ÉTATS. La question qu'un client se
 * pose en l'ouvrant n'est pas « qu'ai-je écrit » — il le sait — mais « est-ce
 * que quelqu'un s'en occupe ». C'est ce que la pastille répond, en premier,
 * avant même le texte.
 */
export default function ClaimsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { session, claims, claimsLoading, refresh, withdrawClaim } = useApp();

  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  // Sans compte, il n'y a pas de réclamation : elle appartient à quelqu'un.
  if (session.kind !== 'client') {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('claimsTitle')} subtitle={t('claimsSub')} back />
        <View style={styles.content}>
          <Card>
            <View style={styles.lockRow}>
              <Ionicons name="lock-closed" size={16} color={c.accent} />
              <Text style={[styles.lockText, { color: c.text }]}>{t('claimsNeedAccount')}</Text>
            </View>
            <Button
              label={t('signIn')}
              variant="accent"
              onPress={() => router.replace('/(auth)/login')}
              style={{ marginTop: Spacing.lg }}
            />
          </Card>
        </View>
      </View>
    );
  }

  const withdraw = async (claim: ApiClaim) => {
    setBusy(claim.id);
    await withdrawClaim(claim.id);
    setBusy(null);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('claimsTitle')} subtitle={t('claimsSub')} back />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}>
        <Button
          label={t('claimNew')}
          variant="accent"
          icon="create-outline"
          onPress={() => router.push('/reclamations/nouvelle')}
        />

        {claimsLoading && claims.length === 0 ? (
          <Text style={[styles.loading, { color: c.textMuted }]}>{t('loading')}</Text>
        ) : claims.length === 0 ? (
          <View style={{ marginTop: Spacing.xxl }}>
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title={t('claimsEmpty')}
              subtitle={t('claimsEmptyHint')}
            />
          </View>
        ) : (
          claims.map((claim) => (
            <ClaimCard
              key={claim.id}
              claim={claim}
              lang={lang}
              busy={busy === claim.id}
              onWithdraw={() => withdraw(claim)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

/**
 * Une couleur par état, et une seule qui appelle l'œil.
 *
 * Le vert va à « résolue », parce que c'est la fin heureuse. « Ouverte »
 * reste neutre : de son point de vue, le client a fait ce qu'il devait, et
 * lui peindre un rouge d'alerte reviendrait à lui reprocher son attente.
 * C'est côté agence que « ouverte » est rouge — là-bas, c'est une action à
 * mener.
 */
function toneOf(status: ClaimStatus, c: ReturnType<typeof useTheme>) {
  switch (status) {
    case 'in_progress':
      return { bg: '#FEF3C7', fg: '#B45309' };
    case 'resolved':
      return { bg: '#DCFCE7', fg: '#15803D' };
    case 'rejected':
      return { bg: c.surfaceAlt ?? '#F1F5F9', fg: c.textMuted };
    case 'withdrawn':
      return { bg: c.surfaceAlt ?? '#F1F5F9', fg: c.textMuted };
    default:
      return { bg: c.primarySoft, fg: c.primary };
  }
}

function ClaimCard({
  claim,
  lang,
  busy,
  onWithdraw,
}: {
  claim: ApiClaim;
  lang: 'fr' | 'zh' | 'en';
  busy: boolean;
  onWithdraw: () => void;
}) {
  const c = useTheme();
  const { t } = useI18n();
  const tone = toneOf(claim.status, c);

  return (
    <Card style={{ marginTop: Spacing.lg }}>
      <View style={styles.top}>
        <Text style={[styles.reference, { color: c.text }]}>{claim.reference}</Text>
        <View style={[styles.pill, { backgroundColor: tone.bg }]}>
          <Text style={[styles.pillText, { color: tone.fg }]}>{t(`claimStatus_${claim.status}`)}</Text>
        </View>
      </View>

      <Text style={[styles.subject, { color: c.textMuted }]}>
        {t(`claimSubject_${claim.subject}`)}
        {claim.parcelReference ? ` · ${claim.parcelReference}` : ''}
      </Text>

      <Text style={[styles.message, { color: c.text }]}>{claim.message}</Text>

      {claim.photos.length ? (
        <Text style={[styles.meta, { color: c.textMuted }]}>
          {t('claimPhotoCount', { count: claim.photos.length })}
        </Text>
      ) : null}

      {/* La réponse de l'agence : c'est pour elle qu'on rouvre l'écran */}
      {claim.response ? (
        <View style={[styles.answer, { borderLeftColor: c.primary, backgroundColor: c.primarySoft }]}>
          <Text style={[styles.answerHead, { color: c.primary }]}>
            {t('claimAnswer')}
            {claim.respondedBy ? ` · ${claim.respondedBy}` : ''}
          </Text>
          <Text style={[styles.answerText, { color: c.text }]}>{claim.response}</Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <Text style={[styles.meta, { color: c.textMuted }]}>
          {formatDateTime(claim.createdAt, lang)}
        </Text>

        {/* Le retrait n'est offert que tant que personne ne s'en est saisi :
            au-delà, la réclamation appartient à la conversation. */}
        {claim.status === 'open' ? (
          <Pressable onPress={onWithdraw} disabled={busy} hitSlop={8}>
            <Text style={[styles.withdraw, { color: busy ? c.textMuted : Palette.red }]}>
              {t('claimWithdraw')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },

  lockRow: { flexDirection: 'row', alignItems: 'center' },
  lockText: { flex: 1, fontSize: FontSize.sm, marginLeft: Spacing.sm },

  loading: { textAlign: 'center', marginTop: Spacing.xxl, fontSize: FontSize.sm },

  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reference: { fontSize: FontSize.base, fontWeight: '800', letterSpacing: 0.4 },
  pill: { paddingHorizontal: Spacing.md, paddingVertical: 4, borderRadius: Radius.pill },
  pillText: { fontSize: FontSize.xs, fontWeight: '700' },

  subject: { fontSize: FontSize.xs, marginTop: 6, fontWeight: '600' },
  message: { fontSize: FontSize.sm, lineHeight: 21, marginTop: Spacing.sm },
  meta: { fontSize: FontSize.xs },

  answer: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderLeftWidth: 3,
  },
  answerHead: { fontSize: FontSize.xs, fontWeight: '700', marginBottom: 4 },
  answerText: { fontSize: FontSize.sm, lineHeight: 21 },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  withdraw: { fontSize: FontSize.xs, fontWeight: '700' },
});
