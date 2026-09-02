import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PhotoPicker } from '@/components/cargo/photo-picker';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { CLAIM_SUBJECTS, type ClaimSubject } from '@/lib/api';
import { uploadPhotos } from '@/lib/photos';
import { useApp } from '@/store/app-store';

/**
 * DÉPOSER UNE RÉCLAMATION
 *
 * Trois champs, et un seul est obligatoire : ce que le client a à dire.
 *
 * ── Pourquoi le motif est une liste fermée ───────────────────────────────
 *
 * Un champ libre donnerait quarante formulations de « le carton était
 * ouvert » et aucun comptage possible. Le motif sert à TRIER la file de
 * l'agence, pas à décrire le problème — c'est le rôle du message, qui reste
 * entièrement libre et n'est jamais reformulé.
 *
 * ── Pourquoi le colis est facultatif ─────────────────────────────────────
 *
 * Parce qu'un client qui n'a pas sa référence sous les yeux doit pouvoir
 * réclamer quand même. Une référence inconnue n'est pas refusée non plus :
 * elle part telle qu'il l'a tapée, et l'agence verra que le colis n'a pas
 * été retrouvé. Refuser ici le renverrait au téléphone, ce que tout ceci
 * cherche précisément à éviter.
 */
export default function NewClaimScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { colis } = useLocalSearchParams<{ colis?: string }>();
  const { createClaim, myParcels } = useApp();

  const [subject, setSubject] = useState<ClaimSubject>('damaged');
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState(typeof colis === 'string' ? colis : '');
  const [photos, setPhotos] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string; photosFailed: number } | null>(null);

  // Dix caractères : la même barre que le serveur, dite avant l'aller-retour.
  const canSubmit = message.trim().length >= 10 && !loading;

  const submit = async () => {
    if (!canSubmit) return;

    setLoading(true);
    setError(null);

    // Les photos d'abord : ce sont souvent la seule preuve du client, et
    // elles n'ont de valeur que si l'agence peut les ouvrir.
    const depot = photos.length ? await uploadPhotos(photos) : null;

    const result = await createClaim({
      sujet: subject,
      message: message.trim(),
      colis: reference.trim() || undefined,
      photos: depot?.urls ?? [],
    });

    setLoading(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setDone({ reference: result.claim.reference, photosFailed: depot?.failed ?? 0 });
  };

  if (done) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('claimNew')} back={false} />
        <ScrollView contentContainerStyle={styles.content}>
          <Card>
            <View style={styles.row}>
              <Ionicons name="checkmark-circle" size={20} color="#15803D" />
              <Text style={[styles.doneTitle, { color: c.text }]}>{t('claimSent')}</Text>
            </View>

            <Text style={[styles.reference, { color: c.primary }]} selectable>
              {done.reference}
            </Text>
            <Text style={[styles.hint, { color: c.textMuted }]}>{t('claimSentHint')}</Text>

            {done.photosFailed > 0 ? (
              <Text style={[styles.hint, { color: c.accent, marginTop: Spacing.sm }]}>
                {t('photosFailed', { count: done.photosFailed })}
              </Text>
            ) : null}

            <Button
              label={t('claimsTitle')}
              variant="primary"
              icon="chatbubble-ellipses-outline"
              onPress={() => router.replace('/reclamations/index')}
              style={{ marginTop: Spacing.lg }}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('claimNew')} subtitle={t('claimNewSub')} back />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionTitle title={t('claimSubject')} icon="pricetag-outline" />
          <Card>
            <View style={styles.subjects}>
              {CLAIM_SUBJECTS.map((id) => {
                const actif = subject === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setSubject(id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: actif ? c.primary : 'transparent',
                        borderColor: actif ? c.primary : c.border,
                      },
                    ]}>
                    <Text
                      style={[styles.chipText, { color: actif ? '#FFFFFF' : c.textMuted }]}>
                      {t(`claimSubject_${id}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <View style={{ height: Spacing.lg }} />

          <SectionTitle title={t('claimMessage')} icon="chatbubble-outline" />
          <Card>
            <TextField
              label={t('claimMessage')}
              value={message}
              onChangeText={setMessage}
              placeholder={t('claimMessageHint')}
              multiline
              numberOfLines={5}
              autoCapitalize="sentences"
              containerStyle={{ marginBottom: Spacing.lg }}
            />

            <TextField
              label={t('claimParcel')}
              value={reference}
              onChangeText={setReference}
              placeholder={myParcels[0]?.reference ?? 'CS-2026-8F3K2Q'}
              autoCapitalize="characters"
              autoCorrect={false}
              containerStyle={{ marginBottom: Spacing.sm }}
            />
            <Text style={[styles.hint, { color: c.textMuted }]}>{t('claimParcelHint')}</Text>
          </Card>

          <View style={{ height: Spacing.lg }} />

          <SectionTitle title={t('photos')} icon="images-outline" />
          <Card>
            <Text style={[styles.hint, { color: c.textMuted, marginBottom: Spacing.md }]}>
              {t('claimPhotosHint')}
            </Text>
            <PhotoPicker photos={photos} onChange={setPhotos} max={4} />
          </Card>

          {error ? (
            <View style={[styles.alert, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="alert-circle" size={16} color={c.accent} />
              <Text style={[styles.alertText, { color: c.accent }]}>{error}</Text>
            </View>
          ) : null}

          <Button
            label={t('claimSubmit')}
            variant="accent"
            size="lg"
            loading={loading}
            disabled={!canSubmit}
            onPress={submit}
            style={{ marginTop: Spacing.xl }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  row: { flexDirection: 'row', alignItems: 'center' },
  doneTitle: { fontSize: FontSize.md, fontWeight: '800', marginLeft: Spacing.sm },
  reference: { fontSize: FontSize.xl, fontWeight: '800', letterSpacing: 1, marginTop: Spacing.md },

  subjects: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: { fontSize: FontSize.xs, fontWeight: '700' },

  hint: { fontSize: FontSize.xs, lineHeight: 18 },

  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  alertText: { flex: 1, fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm },
});
