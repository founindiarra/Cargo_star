import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { LanguagePill } from '@/components/cargo/language-switcher';
import { Sheet } from '@/components/cargo/sheet';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import { useApp } from '@/store/app-store';
import { ROLE_LABEL_KEY, type AgentPermission } from '@/types/agent';

/**
 * Menu de l'espace agent : opérations avancées et administration.
 * Chaque entrée est conditionnée par une permission — les entrées
 * indisponibles restent visibles mais verrouillées, afin que l'agent
 * comprenne ce que son rôle autorise.
 */
export default function AgentMoreScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { agent, signOut, can, visibleParcels, scopeLabel } = useApp();
  const [confirmOut, setConfirmOut] = useState(false);

  if (!agent) return null;

  const agency = agencyById(agent.agencyId);
  const outstanding = visibleParcels
    .filter((p) => p.payment.status !== 'paid')
    .reduce((s, p) => s + p.payment.balance, 0);

  const leave = () => {
    setConfirmOut(false);
    signOut();
    router.replace('/(auth)/welcome');
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader back={false} title={t('moreTab')} right={<LanguagePill onDark />}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{agent.name.charAt(0)}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: Spacing.lg }}>
            <Text style={styles.name} numberOfLines={1}>
              {agent.name}
            </Text>
            <Text style={styles.role} numberOfLines={1}>
              {t(ROLE_LABEL_KEY[agent.role])}
              {agency ? ` · ${agency.city}, ${agency.country}` : ''}
            </Text>
            <Text style={styles.scope} numberOfLines={1}>
              {scopeLabel === 'all' ? t('scopeNetwork') : t('scopeAgency')} · {visibleParcels.length}{' '}
              {t('parcelsSection').toLowerCase()}
            </Text>
          </View>
        </View>
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Opérations */}
        <SectionTitle title={t('operationsSection')} icon="construct-outline" />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          <Row
            icon="add-circle-outline"
            label={t('newParcel')}
            permission="parcel.create"
            can={can}
            onPress={() => router.push('/agent/new')}
          />
          <Row
            icon="layers-outline"
            label={t('batchTitle')}
            permission="batch.apply"
            can={can}
            onPress={() => router.push('/agent/batch')}
          />
          <Row
            icon="card-outline"
            label={t('paymentsSection')}
            value={formatCurrency(outstanding, 'fr')}
            permission="payment.record"
            can={can}
            onPress={() => router.push('/agent/payments')}
            last
          />
        </Card>

        {/* Administration */}
        <SectionTitle title={t('adminSection')} icon="shield-checkmark-outline" />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          <Row
            icon="pricetags-outline"
            label={t('tariffsTitle')}
            permission="tariffs.edit"
            can={can}
            onPress={() => router.push('/agent/settings')}
          />
          <Row
            icon="people-outline"
            label={t('usersSection')}
            permission="users.view"
            can={can}
            onPress={() => router.push('/agent/users')}
          />
          {/*
            Les armateurs : l'agent y a droit autant que l'administrateur,
            parce que c'est lui qui découvre une compagnie au moment de
            charger un conteneur.
          */}
          <Row
            icon="boat-outline"
            label={t('carriersTitle')}
            permission="carrier.manage"
            can={can}
            onPress={() => router.push('/agent/armateurs')}
          />
          <Row
            icon="business-outline"
            label={t('agencies')}
            onPress={() => router.push('/agencies')}
            last
          />
        </Card>

        {/* Client */}
        <SectionTitle title={t('clientSpace')} icon="person-outline" />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          <Row icon="home-outline" label={t('home')} onPress={() => router.push('/(tabs)')} />
          <Row icon="information-circle-outline" label={t('about')} onPress={() => router.push('/about')} />
          <Row icon="help-buoy-outline" label={t('support')} onPress={() => router.push('/support')} last />
        </Card>

        <Button label={t('agentSignOut')} variant="outline" icon="log-out-outline" onPress={() => setConfirmOut(true)} />
        <Text style={[styles.footer, { color: c.textMuted }]}>
          {t('brandName')} · {t('version')} 1.2.0
        </Text>
      </ScrollView>

      <Sheet visible={confirmOut} onClose={() => setConfirmOut(false)} title={t('agentSignOut')}>
        <Text style={[styles.confirmText, { color: c.text }]}>{t('logoutConfirm')}</Text>
        <Button label={t('confirm')} variant="accent" icon="log-out-outline" onPress={leave} />
        <Button
          label={t('cancel')}
          variant="ghost"
          onPress={() => setConfirmOut(false)}
          style={{ marginTop: Spacing.xs }}
        />
      </Sheet>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  permission,
  can,
  onPress,
  last = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value?: string;
  permission?: AgentPermission;
  can?: (p: AgentPermission) => boolean;
  onPress: () => void;
  last?: boolean;
}) {
  const c = useTheme();
  const { t } = useI18n();
  const allowed = !permission || !can || can(permission);

  return (
    <Pressable
      onPress={allowed ? onPress : undefined}
      disabled={!allowed}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: c.border,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
          opacity: allowed ? (pressed ? 0.7 : 1) : 0.45,
        },
      ]}>
      <View style={[styles.rowIcon, { backgroundColor: allowed ? c.primarySoft : c.surfaceAlt }]}>
        <Ionicons name={icon} size={17} color={allowed ? c.primary : c.textMuted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: c.text }]}>{label}</Text>
        {!allowed ? (
          <Text style={[styles.rowLocked, { color: c.textMuted }]}>{t('noPermission')}</Text>
        ) : null}
      </View>
      {value ? <Text style={[styles.rowValue, { color: c.textMuted }]}>{value}</Text> : null}
      <Ionicons
        name={allowed ? 'chevron-forward' : 'lock-closed'}
        size={15}
        color={c.textMuted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  profile: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Palette.white, fontSize: FontSize.lg, fontWeight: '800' },
  name: { color: Palette.white, fontSize: FontSize.md, fontWeight: '800' },
  role: { color: Palette.navy300, fontSize: FontSize.xs, marginTop: 2 },
  scope: { color: Palette.navy300, fontSize: 10, marginTop: 1 },

  row: { flexDirection: 'row', alignItems: 'center', padding: Spacing.lg },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  rowLabel: { fontSize: FontSize.base, fontWeight: '600' },
  rowLocked: { fontSize: 10, marginTop: 1 },
  rowValue: { fontSize: FontSize.sm, fontWeight: '700', marginRight: Spacing.sm },

  footer: { fontSize: FontSize.xs, textAlign: 'center', marginTop: Spacing.xxl },
  confirmText: { fontSize: FontSize.base, lineHeight: 22, marginBottom: Spacing.xl },
});
