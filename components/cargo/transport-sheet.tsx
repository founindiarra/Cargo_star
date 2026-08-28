import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Sheet } from '@/components/cargo/sheet';
import { Button } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { ApiError, parcelsApi, type ApiCarrier, type ApiShipping } from '@/lib/api';

/**
 * Rattachement d'un colis à un conteneur — armateur, numéro, et les DEUX
 * dates d'arrivée.
 *
 * C'est le geste de l'agent au moment où il traite le colis reçu : il sait
 * sur quel navire il part et ce que l'armateur annonce comme date d'arrivée.
 *
 * Les deux dates se saisissent ici, au même endroit que le conteneur :
 * celle que l'armateur ANNONCE, et celle qu'on CONSTATE une fois le bateau
 * à quai. Elles ne se confondent jamais — la première bouge au gré des
 * retards, la seconde ne bouge plus, et c'est leur écart qui renseigne le
 * client. La seconde reste vide tant que le bateau n'est pas arrivé.
 *
 * Le numéro de conteneur est vérifié par le serveur selon la norme ISO 6346
 * — quatre lettres, sept chiffres, dont le dernier est une clé de contrôle.
 * Un chiffre qui saute à la saisie enverrait le client suivre un conteneur
 * qui n'existe pas ; mieux vaut refuser tout de suite.
 */
export function TransportSheet({
  visible,
  onClose,
  parcelId,
  shipping,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  parcelId: string;
  shipping?: ApiShipping | null;
  onSaved?: (shipping: ApiShipping) => void;
}) {
  const c = useTheme();
  const { t } = useI18n();

  const [carriers, setCarriers] = useState<ApiCarrier[]>([]);
  const [carrier, setCarrier] = useState<string | null>(shipping?.carrier ?? null);
  const [container, setContainer] = useState(shipping?.containerNumber ?? '');
  const [eta, setEta] = useState((shipping?.eta ?? '').slice(0, 10));
  const [reelle, setReelle] = useState((shipping?.arrivedAt ?? '').slice(0, 10));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // La liste vient du serveur : les deux Dashboards proposent ainsi
  // exactement les mêmes armateurs, sans liste en dur à tenir à jour.
  useEffect(() => {
    if (!visible) return;

    parcelsApi
      .carriers()
      .then(setCarriers)
      .catch(() => setCarriers([]));
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    setCarrier(shipping?.carrier ?? null);
    setContainer(shipping?.containerNumber ?? '');
    setEta((shipping?.eta ?? '').slice(0, 10));
    setReelle((shipping?.arrivedAt ?? '').slice(0, 10));
    setError(null);
    setFieldErrors({});
  }, [visible, shipping]);

  const enregistrer = async () => {
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      const colis = await parcelsApi.setTransport(parcelId, {
        armateur: carrier ?? '',
        conteneur: container.trim(),
        eta: eta.trim(),
        arrivee_reelle: reelle.trim(),
      });

      onSaved?.((colis as { shipping: ApiShipping }).shipping);
      onClose();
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

  // Les armateurs prioritaires — Maersk et MSC — remontent en tête : ce sont
  // ceux qu'on suit le plus souvent.
  const ordonnes = [...carriers].sort((a, b) => Number(b.prioritaire) - Number(a.prioritaire));

  return (
    <Sheet visible={visible} onClose={onClose} title={t('transportTitle')}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 460 }}>
        <Text style={[styles.label, { color: c.textMuted }]}>{t('shipCarrier')}</Text>
        <View style={styles.carriers}>
          {ordonnes.map((a) => {
            const choisi = carrier === a.id;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityState={{ selected: choisi }}
                onPress={() => setCarrier(choisi ? null : a.id)}
                style={({ pressed }) => [
                  styles.carrier,
                  {
                    backgroundColor: choisi ? c.primary : c.surfaceAlt,
                    borderColor: choisi ? c.primary : c.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                {a.prioritaire ? (
                  <Ionicons
                    name="star"
                    size={11}
                    color={choisi ? '#FFFFFF' : c.textMuted}
                    style={{ marginRight: 4 }}
                  />
                ) : null}
                <Text style={[styles.carrierText, { color: choisi ? '#FFFFFF' : c.text }]}>
                  {a.nom}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <FieldError message={fieldErrors.armateur} />

        <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('shipContainer')}
        </Text>
        <TextInput
          value={container}
          onChangeText={setContainer}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="CSQU3054383"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('containerHint')}</Text>
        <FieldError message={fieldErrors.conteneur} />

        <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('shipEta')}
        </Text>
        <TextInput
          value={eta}
          onChangeText={setEta}
          autoCorrect={false}
          placeholder="2026-10-14"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('etaHint')}</Text>
        <FieldError message={fieldErrors.eta} />

        <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('shipRealArrival')}
        </Text>
        <TextInput
          value={reelle}
          onChangeText={setReelle}
          autoCorrect={false}
          placeholder="2026-10-18"
          placeholderTextColor={c.textMuted}
          style={[styles.input, { backgroundColor: c.surfaceAlt, borderColor: c.border, color: c.text }]}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>{t('realArrivalHint')}</Text>
        <FieldError message={fieldErrors.arrivee_reelle} />

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: c.accentSoft }]}>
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
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
  },
  carriers: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  carrier: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
  },
  carrierText: { fontSize: FontSize.sm, fontWeight: '700' },
  input: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.base,
    fontWeight: '700',
    letterSpacing: 1,
  },
  hint: { fontSize: FontSize.xs, marginTop: Spacing.xs, lineHeight: 16 },
  fieldError: { fontSize: FontSize.xs, marginTop: Spacing.xs, fontWeight: '600' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: Spacing.md,
    marginTop: Spacing.lg,
  },
  errorText: { fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm, flex: 1 },
});
