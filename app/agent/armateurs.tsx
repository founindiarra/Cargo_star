import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { Sheet } from '@/components/cargo/sheet';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { ApiError, parcelsApi, type ApiCarrier } from '@/lib/api';
import { useApp } from '@/store/app-store';

/**
 * ARMATEURS — ÉCRAN D'ADMINISTRATION
 *
 * L'administrateur et l'agent enregistrent ici les compagnies maritimes. Ce
 * sont elles que le client retrouvera dans sa liste de sélection au moment
 * de suivre son bateau : une compagnie qui n'est pas ici n'existe nulle part
 * dans l'application.
 *
 * ── Retirer, pas supprimer ──────────────────────────────────────────────
 *
 * Un armateur qu'on cesse d'utiliser sort de la liste mais reste en base :
 * les colis déjà partis chez lui gardent son nom et son lien de suivi. Le
 * supprimer les laisserait avec un conteneur orphelin.
 */
export default function AgentCarriersScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const { can } = useApp();

  const [carriers, setCarriers] = useState<ApiCarrier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const autorise = can('carrier.manage');

  /*
   * `useFocusEffect` et non `useEffect` : les onglets restent montés dans
   * Expo Router, et un simple effet ne rejouerait pas au retour sur l'écran
   * — la liste afficherait indéfiniment l'état du premier affichage.
   */
  const charger = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setCarriers(await parcelsApi.carriers());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('serverUnreachable'));
      setCarriers([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  const basculer = async (armateur: ApiCarrier) => {
    const vise = !(armateur.actif ?? true);

    try {
      const maj = await parcelsApi.updateCarrier(armateur.id, { actif: vise });
      // Le serveur ne rend que les actifs : on relit plutôt que de deviner
      // ce que la liste est devenue.
      void maj;
      await charger();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('serverUnreachable'));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('carriersTitle')} subtitle={t('carriersHint')} back />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {autorise ? (
          <Button
            label={t('carrierAdd')}
            icon="add-circle-outline"
            variant="accent"
            onPress={() => setFormOpen(true)}
            style={{ marginBottom: Spacing.xl }}
          />
        ) : (
          <View style={[styles.locked, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
            <Ionicons name="lock-closed-outline" size={14} color={c.textMuted} />
            <Text style={[styles.lockedText, { color: c.textMuted }]}>{t('noPermission')}</Text>
          </View>
        )}

        {error ? (
          <View style={[styles.error, { backgroundColor: c.accentSoft }]}>
            <Ionicons name="alert-circle" size={15} color={c.accent} />
            <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
          </View>
        ) : null}

        <SectionTitle title={t('carriersTitle')} icon="boat-outline" />

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={c.primary} />
          </View>
        ) : carriers.length === 0 ? (
          <Card>
            <Text style={[styles.empty, { color: c.textMuted }]}>{t('carriersEmpty')}</Text>
          </Card>
        ) : (
          <Card padded={false}>
            {carriers.map((a, i) => (
              <View
                key={a.id}
                style={[
                  styles.row,
                  {
                    borderBottomColor: c.border,
                    borderBottomWidth: i === carriers.length - 1 ? 0 : StyleSheet.hairlineWidth,
                  },
                ]}>
                <View style={[styles.rowIcon, { backgroundColor: c.primarySoft }]}>
                  <Ionicons
                    name={a.prioritaire ? 'star' : 'boat-outline'}
                    size={16}
                    color={c.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowName, { color: c.text }]} numberOfLines={1}>
                    {a.nom}
                  </Text>
                  <Text style={[styles.rowCode, { color: c.textMuted }]} numberOfLines={1}>
                    {a.code ? `${a.code} · ` : ''}
                    {t('carrierActive')}
                  </Text>
                </View>

                {autorise ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('carrierDisable')} ${a.nom}`}
                    onPress={() => void basculer(a)}
                    hitSlop={8}
                    style={({ pressed }) => [styles.rowAction, { opacity: pressed ? 0.6 : 1 }]}>
                    <Ionicons name="eye-off-outline" size={17} color={c.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <CarrierForm
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void charger();
        }}
      />
    </View>
  );
}

/**
 * Saisie d'un armateur.
 *
 * Deux champs obligatoires seulement — le nom et l'adresse de suivi. Le
 * `{conteneur}` dans l'adresse est vérifié par le serveur : sans lui, le
 * bouton du client ouvrirait la page d'accueil de l'armateur au lieu de la
 * fiche de son conteneur, et l'erreur ne se verrait qu'au premier clic.
 */
function CarrierForm({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const c = useTheme();
  const { t } = useI18n();

  const [nom, setNom] = useState('');
  const [code, setCode] = useState('');
  const [url, setUrl] = useState('');
  const [prioritaire, setPrioritaire] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const enregistrer = async () => {
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      await parcelsApi.addCarrier({
        nom: nom.trim(),
        code: code.trim() || undefined,
        tracking_url: url.trim(),
        prioritaire,
      });

      setNom('');
      setCode('');
      setUrl('');
      setPrioritaire(false);
      onSaved();
    } catch (e) {
      if (e instanceof ApiError) {
        setFieldErrors(e.errors ?? {});
        setError(e.offline ? t('serverUnreachable') : e.message);
      } else {
        setError(t('serverUnreachable'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t('carrierAdd')}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 420 }}>
        <Text style={[styles.label, { color: c.textMuted }]}>{t('carrierName')}</Text>
        <TextInput
          value={nom}
          onChangeText={setNom}
          autoCorrect={false}
          placeholder="Maersk"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <FieldError message={fieldErrors.nom} />

        <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('carrierCode')}
        </Text>
        <TextInput
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="MAEU"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('carrierCodeHint')}</Text>
        <FieldError message={fieldErrors.code} />

        <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('carrierUrl')}
        </Text>
        <TextInput
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://www.maersk.com/tracking/{conteneur}"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('carrierUrlHint')}</Text>
        <FieldError message={fieldErrors.tracking_url} />

        <View style={styles.switchRow}>
          <Text style={[styles.switchLabel, { color: c.text }]}>{t('carrierPriority')}</Text>
          <Switch value={prioritaire} onValueChange={setPrioritaire} />
        </View>

        {error ? (
          <View style={[styles.error, { backgroundColor: c.accentSoft }]}>
            <Ionicons name="alert-circle" size={15} color={c.accent} />
            <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      <Button
        label={t('save')}
        variant="accent"
        loading={loading}
        onPress={enregistrer}
        style={{ marginTop: Spacing.lg }}
      />
      <Button label={t('cancel')} variant="ghost" onPress={onClose} style={{ marginTop: Spacing.sm }} />
    </Sheet>
  );
}

function FieldError({ message }: { message?: string }) {
  const c = useTheme();
  if (!message) return null;

  return <Text style={[styles.fieldError, { color: c.accent }]}>{message}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  state: { alignItems: 'center', paddingVertical: Spacing.xxxl },
  empty: { fontSize: FontSize.sm, lineHeight: 20 },

  locked: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.xl,
  },
  lockedText: { fontSize: FontSize.xs, marginLeft: 6, flex: 1 },

  row: { flexDirection: 'row', alignItems: 'center', padding: Spacing.lg },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  rowName: { fontSize: FontSize.base, fontWeight: '700' },
  rowCode: { fontSize: FontSize.xs, marginTop: 1 },
  rowAction: { padding: Spacing.xs },

  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
  },
  input: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.base,
    fontWeight: '600',
  },
  hint: { fontSize: FontSize.xs, marginTop: Spacing.xs, lineHeight: 16 },
  fieldError: { fontSize: FontSize.xs, marginTop: Spacing.xs, fontWeight: '600' },

  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
  },
  switchLabel: { fontSize: FontSize.sm, fontWeight: '600', flex: 1, marginRight: Spacing.md },

  error: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    marginBottom: Spacing.md,
  },
  errorText: { fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm, flex: 1 },
});
