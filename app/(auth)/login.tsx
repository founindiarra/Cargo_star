import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { TextField } from '@/components/cargo/text-field';
import { Button } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { API_BASE_URL } from '@/lib/api';
import { useApp } from '@/store/app-store';

/**
 * Écran de connexion commun aux clients et au personnel CARGO STAR.
 *
 * L'identifiant et le mot de passe sont vérifiés par l'API : c'est le rôle
 * renvoyé par le serveur qui détermine l'espace d'arrivée, un agent
 * n'atterrit jamais sur l'accueil client. L'identifiant accepte
 * indifféremment l'adresse e-mail ou le numéro de téléphone.
 */
export default function LoginScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { signIn, continueAsGuest } = useApp();

  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);

  const canSubmit = identifier.trim().length > 3 && secret.length >= 4 && !loading;

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    setDetail(null);
    setShowDetail(false);
    setLoading(true);

    console.log('[connexion] envoi', { url: `${API_BASE_URL}/api/login.php`, identifiant: identifier.trim() });

    const result = await signIn(identifier, secret);

    setLoading(false);

    if (!result.ok) {
      console.warn('[connexion] échec', result.reason, '\n', result.detail ?? result.message);

      // Le serveur renvoie déjà un message explicite (identifiants refusés,
      // compte verrouillé, compte suspendu). On ne le remplace que lorsqu'il
      // n'a pas pu être joint du tout.
      setDetail(result.detail ?? null);
      setError(
        result.reason === 'offline' ? t('serverUnreachable') : result.message,
      );
      return;
    }

    console.log('[connexion] réussie', result.user.uuid, result.user.role);
    router.replace(result.home as '/(tabs)');
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('signIn')} subtitle={t('brandTagline')} back />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <TextField
            label={t('loginIdentifier')}
            icon="person-outline"
            value={identifier}
            onChangeText={(v) => {
              setIdentifier(v);
              setError(null);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('loginIdentifierHint')}
          />

          <TextField
            label={t('password')}
            icon="lock-closed-outline"
            value={secret}
            onChangeText={(v) => {
              setSecret(v);
              setError(null);
            }}
            secure
            placeholder="••••••••"
          />

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: c.accentSoft }]}>
              <View style={styles.errorHead}>
                <Ionicons name="alert-circle" size={15} color={c.accent} />
                <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
              </View>

              {detail ? (
                <Pressable onPress={() => setShowDetail((v) => !v)} hitSlop={8} style={styles.detailToggle}>
                  <Ionicons
                    name={showDetail ? 'chevron-down' : 'chevron-forward'}
                    size={13}
                    color={c.textMuted}
                  />
                  <Text style={[styles.detailToggleText, { color: c.textMuted }]}>{t('technicalDetails')}</Text>
                </Pressable>
              ) : null}

              {showDetail && detail ? (
                <Text selectable style={[styles.detailText, { color: c.textMuted, borderColor: c.border }]}>
                  {detail}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Pressable onPress={() => {}} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
            <Text style={[styles.link, { color: c.accent }]}>{t('forgotPassword')}</Text>
          </Pressable>

          <Button
            label={t('signIn')}
            onPress={submit}
            variant="accent"
            size="lg"
            loading={loading}
            disabled={!canSubmit}
            style={{ marginTop: Spacing.xl }}
          />

          <Button
            label={t('agentQuickAccess')}
            icon="keypad-outline"
            variant="outline"
            onPress={() => router.push('/(auth)/agent')}
            style={{ marginTop: Spacing.md }}
          />

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: c.textMuted }]}>{t('noAccount')} </Text>
            <Pressable onPress={() => router.replace('/(auth)/register')} hitSlop={8}>
              <Text style={[styles.link, { color: c.primary }]}>{t('signUp')}</Text>
            </Pressable>
          </View>

          {/* Sans compte : la recherche par téléphone, et non un espace vide */}
          <Button
            label={t('guestMode')}
            variant="ghost"
            icon="search-outline"
            onPress={() => {
              continueAsGuest();
              router.push('/mes-colis');
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingTop: Spacing.xxl, paddingBottom: Spacing.huge },
  link: { fontSize: FontSize.sm, fontWeight: '700' },

  errorBox: {
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginBottom: Spacing.md,
  },
  errorHead: { flexDirection: 'row', alignItems: 'center' },
  errorText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: 6, flex: 1 },

  detailToggle: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm },
  detailToggleText: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 4 },
  detailText: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },

  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginVertical: Spacing.xl },
  footerText: { fontSize: FontSize.sm },
});
