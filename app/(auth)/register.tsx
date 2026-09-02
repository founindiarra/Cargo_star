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

import { CountryPicker } from '@/components/cargo/country-picker';
import { NavyHeader } from '@/components/cargo/header';
import { TextField } from '@/components/cargo/text-field';
import { Button } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { API_BASE_URL, diagnoseApi } from '@/lib/api';
import type { Country } from '@/data/countries';
import { useApp } from '@/store/app-store';

/** Règle appliquée par l'API : 8 caractères minimum, une lettre et un chiffre. */
const PASSWORD_OK = (value: string) => value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);

/**
 * Création d'un compte client. Le compte est créé côté serveur, qui renvoie
 * directement les jetons : l'utilisateur arrive connecté sur son espace.
 */
export default function RegisterScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { signUp } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  /** Pays de résidence — obligatoire, enregistré dans le profil */
  const [country, setCountry] = useState<Country | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Erreurs renvoyées champ par champ par l'API */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  /* — Diagnostic — */
  /** Résumé technique du dernier échec : adresse, statut HTTP, message serveur */
  const [detail, setDetail] = useState<string | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);

  const passwordStrong = PASSWORD_OK(password);
  const passwordsMatch = password.length > 0 && password === confirm;
  const canSubmit =
    name.trim().length > 1 &&
    email.trim().length > 3 &&
    // Le pays est obligatoire : c'est lui qui rattache le compte à une
    // zone de livraison, et le deviner après coup coûte un aller-retour
    // avec le client.
    country !== null &&
    passwordStrong &&
    passwordsMatch &&
    !loading;

  const clearErrors = () => {
    setError(null);
    setFieldErrors({});
    setDetail(null);
    setShowDetail(false);
    setDiagnostic(null);
  };

  const submit = async () => {
    if (!canSubmit) return;
    clearErrors();
    setLoading(true);

    /**
     * Choisir un pays amorce le téléphone avec son indicatif. Si le client
     * s'arrête là, le champ ne contient qu'un « +221 » : ce n'est pas un
     * numéro, et l'envoyer ferait échouer l'inscription sur un champ que
     * personne n'a vraiment rempli — alors que le téléphone est facultatif.
     * On le traite donc comme vide.
     */
    const saisi = phone.trim();
    const seulementIndicatif =
      country !== null && saisi.replace(/\D/g, '') === country.dial.replace(/\D/g, '');

    const payload = {
      fullName: name.trim(),
      email: email.trim(),
      phone: saisi && !seulementIndicatif ? saisi : undefined,
      password,
      // Code ISO à deux lettres — c'est ce que la colonne `pays` attend.
      country: country?.code,
    };

    // Trace de la tentative — le mot de passe n'y figure jamais.
    console.log('[inscription] envoi', {
      url: `${API_BASE_URL}/api/auth.php?action=register`,
      nom: payload.fullName,
      email: payload.email,
      telephone: payload.phone ?? '(vide)',
      pays: payload.country ?? '(vide)',
    });

    const result = await signUp(payload);

    setLoading(false);

    if (!result.ok) {
      console.warn('[inscription] échec', result.reason, '\n', result.detail ?? result.message);

      setFieldErrors(result.errors ?? {});
      setDetail(result.detail ?? null);
      setError(
        result.reason === 'offline' ? t('serverUnreachable') : result.message,
      );
      return;
    }

    console.log('[inscription] compte créé', result.user.uuid, result.user.role);
    router.replace(result.home as '/(tabs)');
  };

  /** Cherche où répond réellement l'API — utile quand l'adresse est en cause. */
  const runDiagnostic = async () => {
    setDiagnosing(true);
    const report = await diagnoseApi();
    setDiagnosing(false);
    setDiagnostic(report);
    setShowDetail(true);
    console.log('[inscription] diagnostic\n' + report);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('signUp')} subtitle={t('brandTagline')} back />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <TextField
            label={t('fullName')}
            icon="person-outline"
            value={name}
            onChangeText={(v) => {
              setName(v);
              clearErrors();
            }}
            placeholder="Amadou Traoré"
          />
          <FieldError message={fieldErrors.nom} />

          <TextField
            label={t('email')}
            icon="mail-outline"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearErrors();
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="client@cargostar.com"
          />
          <FieldError message={fieldErrors.email} />

          {/*
            Le pays précède le téléphone : l'indicatif du pays choisi sert de
            repère pour le numéro, et pré-remplit le champ s'il est vide.
          */}
          <CountryPicker
            label={t('country')}
            value={country?.code ?? null}
            error={Boolean(fieldErrors.pays)}
            onChange={(choisi) => {
              setCountry(choisi);
              clearErrors();
              // On amorce le numéro avec l'indicatif, sans jamais écraser
              // ce qui a déjà été saisi.
              setPhone((actuel) => (actuel.trim() === '' ? `${choisi.dial} ` : actuel));
            }}
          />
          <FieldError message={fieldErrors.pays} />

          <TextField
            label={t('phone')}
            icon="call-outline"
            value={phone}
            onChangeText={(v) => {
              setPhone(v);
              clearErrors();
            }}
            keyboardType="phone-pad"
            placeholder={country ? `${country.dial} 07 00 00 00 00` : '+225 07 00 00 00 00'}
          />
          <FieldError message={fieldErrors.telephone} />

          <TextField
            label={t('password')}
            icon="lock-closed-outline"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearErrors();
            }}
            secure
            placeholder="••••••••"
          />

          {/* Règle affichée en permanence : elle guide au lieu de sanctionner */}
          <Text
            style={[
              styles.hint,
              { color: password.length === 0 || passwordStrong ? c.textMuted : c.accent },
            ]}>
            {t('passwordRule')}
          </Text>
          <FieldError message={fieldErrors.password} />

          <TextField
            label={t('confirmPassword')}
            icon="lock-closed-outline"
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              clearErrors();
            }}
            secure
            placeholder="••••••••"
          />

          {confirm.length > 0 && !passwordsMatch ? (
            <Text style={[styles.fieldError, { color: c.accent }]}>
              {t('confirmPassword')} ≠ {t('password')}
            </Text>
          ) : null}

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: c.accentSoft }]}>
              <View style={styles.errorHead}>
                <Ionicons name="alert-circle" size={15} color={c.accent} />
                <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
              </View>

              {/* Le message ci-dessus est destiné à l'utilisateur ; celui-ci
                  sert à comprendre ce qui s'est réellement passé. */}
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

              {showDetail && diagnostic ? (
                <Text selectable style={[styles.detailText, { color: c.textMuted, borderColor: c.border }]}>
                  {diagnostic}
                </Text>
              ) : null}

              <Button
                label={diagnosing ? t('diagnosticRunning') : t('runDiagnostic')}
                variant="ghost"
                size="sm"
                icon="pulse-outline"
                loading={diagnosing}
                full={false}
                onPress={runDiagnostic}
                style={{ marginTop: Spacing.xs, alignSelf: 'flex-start' }}
              />
            </View>
          ) : null}

          {/*
            * Ce que l'inscription fait de plus, et qui ne se devine pas :
            * les colis déjà enregistrés au comptoir sous ce numéro ou cette
            * adresse apparaissent seuls. Le dire ici évite l'appel à
            * l'agence — « j'ai créé mon compte, où sont mes colis ? » — et
            * donne une raison de renseigner le numéro avec soin.
            */}
          <View style={[styles.linkNotice, { backgroundColor: c.primarySoft }]}>
            <Ionicons name="link-outline" size={15} color={c.primary} />
            <Text style={[styles.linkNoticeText, { color: c.primary }]}>{t('registerLinkNotice')}</Text>
          </View>

          <Button
            label={t('createAccount')}
            onPress={submit}
            variant="accent"
            size="lg"
            loading={loading}
            disabled={!canSubmit}
            style={{ marginTop: Spacing.lg }}
          />

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: c.textMuted }]}>{t('hasAccount')} </Text>
            <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8}>
              <Text style={[styles.link, { color: c.primary }]}>{t('signIn')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Message d'erreur d'un champ, renvoyé par l'API */
function FieldError({ message }: { message?: string }) {
  const c = useTheme();
  if (!message) return null;
  return <Text style={[styles.fieldError, { color: c.accent }]}>{message}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingTop: Spacing.xxl, paddingBottom: Spacing.huge },
  link: { fontSize: FontSize.sm, fontWeight: '700' },

  hint: { fontSize: FontSize.xs, marginTop: -Spacing.sm, marginBottom: Spacing.lg },
  linkNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginTop: Spacing.sm,
  },
  linkNoticeText: { flex: 1, fontSize: FontSize.xs, lineHeight: 18, marginLeft: Spacing.sm, fontWeight: '600' },
  fieldError: { fontSize: FontSize.xs, fontWeight: '600', marginTop: -Spacing.sm, marginBottom: Spacing.md },

  errorBox: {
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginTop: Spacing.sm,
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

  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: Spacing.xl },
  footerText: { fontSize: FontSize.sm },
});
