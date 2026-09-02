import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { StarLogo } from '@/components/cargo/brand';
import { NavyHeader } from '@/components/cargo/header';
import { LanguagePill } from '@/components/cargo/language-switcher';
import { NotificationBell } from '@/components/cargo/notification-bell';
import { Sheet } from '@/components/cargo/sheet';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { useApp } from '@/store/app-store';
import { ROLE_LABEL_KEY } from '@/types/agent';

/** Appuis sur la ligne « Version » ouvrant la connexion personnel */
const STAFF_TAPS = 5;

export default function AccountScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { session, signOut, pushEnabled, setPushEnabled, myParcels, agent, staff, openClaimCount } =
    useApp();

  const taps = useRef(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);

  const isGuest = session.kind !== 'client';
  const displayName = session.kind === 'client' ? session.name : t('guestAccount');
  const displaySub = session.kind === 'client' ? session.email : t('brandTagline');
  const initial = session.kind === 'client' ? session.name.charAt(0).toUpperCase() : '?';

  /**
   * Un membre du personnel déjà connecté dispose d'une entrée visible vers son
   * dashboard (bandeau ci-dessous). Les cinq appuis sur la ligne de version
   * restent le raccourci discret vers la connexion personnel pour un appareil
   * ouvert sur une session client.
   */
  const staffTap = () => {
    taps.current += 1;
    if (taps.current >= STAFF_TAPS - 2 && taps.current < STAFF_TAPS) setHintVisible(true);
    if (taps.current >= STAFF_TAPS) {
      taps.current = 0;
      setHintVisible(false);
      router.push(staff ? '/agent' : '/(auth)/agent');
    }
  };

  const doSignOut = () => {
    setConfirmOut(false);
    signOut();
    router.replace('/(auth)/welcome');
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        back={false}
        title={t('account')}
        right={
          <View style={styles.headerActions}>
            <LanguagePill onDark />
            <NotificationBell onDark />
          </View>
        }>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: Spacing.lg }}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {displaySub}
            </Text>
            {session.kind === 'client' ? (
              <Text style={styles.accountId} numberOfLines={1}>
                {t('accountId')} · {session.accountId}
              </Text>
            ) : null}
          </View>
          {isGuest ? (
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={({ pressed }) => [styles.signInPill, { opacity: pressed ? 0.8 : 1 }]}>
              <Text style={styles.signInText}>{t('signIn')}</Text>
            </Pressable>
          ) : null}
        </View>
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Bandeau agent actif */}
        {staff && agent ? (
          <Pressable onPress={() => router.push('/agent')}>
            <View style={[styles.agentBanner, { backgroundColor: c.primary }]}>
              <Ionicons name="shield-checkmark" size={18} color={Palette.white} />
              <View style={{ flex: 1, marginLeft: Spacing.md }}>
                <Text style={styles.agentBannerTitle}>{t('backToDashboard')}</Text>
                <Text style={styles.agentBannerSub}>
                  {agent.name} · {t(ROLE_LABEL_KEY[agent.role])}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={Palette.white} />
            </View>
          </Pressable>
        ) : null}

        {/* Paramètres */}
        <SectionTitle title={t('settings')} icon="settings-outline" />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          <Row
            icon="notifications-outline"
            label={t('pushNotifications')}
            right={
              <Switch
                value={pushEnabled}
                onValueChange={setPushEnabled}
                trackColor={{ true: c.accent, false: c.borderStrong }}
                thumbColor={Palette.white}
              />
            }
          />
          <Row icon="language-outline" label={t('language')} right={<LanguagePill />} last />
        </Card>

        {/* CARGO STAR */}
        {/* Le logo remplace l'ancienne icône étoile générique. */}
        <SectionTitle title={t('brandName')} glyph={<StarLogo size={18} background="transparent" />} />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          {/*
            Mes conteneurs : le client y choisit celui qu'il veut suivre.
            Placé avant les agences parce que c'est ce qu'il vient chercher.
          */}
          <Row
            icon="boat-outline"
            label={t('myContainers')}
            chevron
            onPress={() => router.push('/conteneurs')}
          />
          {/*
            Les réclamations vivent ici plutôt que dans un onglet : on n'y
            va pas tous les jours, mais quand on y va, il faut la trouver
            tout de suite. Le compteur montre ce qui attend une réponse.
          */}
          <Row
            icon="chatbubble-ellipses-outline"
            label={t('claimsTitle')}
            badge={openClaimCount > 0 ? String(openClaimCount) : undefined}
            chevron
            onPress={() => router.push('/reclamations/index')}
          />
          <Row
            icon="business-outline"
            label={t('agencies')}
            chevron
            onPress={() => router.push('/agencies')}
          />
          <Row
            icon="information-circle-outline"
            label={t('about')}
            chevron
            onPress={() => router.push('/about')}
          />
          <Row
            icon="help-buoy-outline"
            label={t('support')}
            chevron
            onPress={() => router.push('/support')}
            last
          />
        </Card>

        {/* Application */}
        <SectionTitle title={t('settings')} icon="phone-portrait-outline" />
        <Card padded={false} style={{ marginBottom: Spacing.xxl }}>
          <Row icon="cube-outline" label={t('myParcels')} right={<Value text={String(myParcels.length)} />} />
          <Row
            icon="pricetag-outline"
            label={t('version')}
            right={<Value text="1.2.0" />}
            onPress={staffTap}
            last
          />
        </Card>

        {hintVisible ? (
          <Text style={[styles.hint, { color: c.textMuted }]}>· · ·</Text>
        ) : null}

        {session.kind === 'client' ? (
          <Button label={t('logout')} variant="outline" icon="log-out-outline" onPress={() => setConfirmOut(true)} />
        ) : (
          <Button
            label={t('signUp')}
            variant="accent"
            icon="person-add-outline"
            onPress={() => router.push('/(auth)/register')}
          />
        )}

        <View style={styles.footer}>
          <StarLogo size={30} background={c.surfaceAlt} />
          <Text style={[styles.footerText, { color: c.textMuted }]}>
            {t('brandName')} — {t('brandTagline')}
          </Text>
        </View>
      </ScrollView>

      <Sheet visible={confirmOut} onClose={() => setConfirmOut(false)} title={t('logout')}>
        <Text style={[styles.confirmText, { color: c.text }]}>{t('logoutConfirm')}</Text>
        <Button label={t('confirm')} variant="accent" icon="log-out-outline" onPress={doSignOut} />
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

function Value({ text }: { text: string }) {
  const c = useTheme();
  return <Text style={[styles.value, { color: c.textMuted }]}>{text}</Text>;
}

function Row({
  icon,
  label,
  right,
  badge,
  chevron = false,
  last = false,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  right?: React.ReactNode;
  /** Compteur discret, à droite du libellé — ce qui attend une action */
  badge?: string;
  chevron?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const c = useTheme();
  const content = (
    <View
      style={[
        styles.row,
        { borderBottomColor: c.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
      ]}>
      <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={17} color={c.primary} />
      </View>
      <Text style={[styles.rowLabel, { color: c.text, flex: 1 }]}>{label}</Text>
      {badge ? (
        <View style={[styles.rowBadge, { backgroundColor: Palette.red }]}>
          <Text style={styles.rowBadgeText}>{badge}</Text>
        </View>
      ) : null}
      {right}
      {chevron ? <Ionicons name="chevron-forward" size={16} color={c.textMuted} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  rowBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },

  // Sélecteur de langue puis cloche, alignés à droite de l'en-tête.
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  profile: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: Palette.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Palette.white, fontSize: FontSize.xl, fontWeight: '800' },
  name: { color: Palette.white, fontSize: FontSize.md, fontWeight: '800' },
  sub: { color: Palette.navy300, fontSize: FontSize.xs, marginTop: 2 },
  accountId: { color: Palette.navy300, fontSize: 10, marginTop: 1, letterSpacing: 0.5 },
  signInPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
  },
  signInText: { color: Palette.white, fontSize: FontSize.xs, fontWeight: '700' },

  agentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    marginBottom: Spacing.xxl,
  },
  agentBannerTitle: { color: Palette.white, fontSize: FontSize.sm, fontWeight: '800' },
  agentBannerSub: { color: Palette.navy300, fontSize: FontSize.xs, marginTop: 1 },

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
  value: { fontSize: FontSize.sm, fontWeight: '600', marginRight: Spacing.sm },

  hint: { textAlign: 'center', fontSize: FontSize.lg, letterSpacing: 4, marginBottom: Spacing.md },
  confirmText: { fontSize: FontSize.base, lineHeight: 22, marginBottom: Spacing.xl },

  footer: { alignItems: 'center', marginTop: Spacing.xxxl },
  footerText: { fontSize: FontSize.xs, marginTop: Spacing.xs, textAlign: 'center' },
});
