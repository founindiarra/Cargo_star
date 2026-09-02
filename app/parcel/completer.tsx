import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PhotoPicker } from '@/components/cargo/photo-picker';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { uploadPhotos } from '@/lib/photos';
import { useApp } from '@/store/app-store';

/**
 * LE CLIENT COMPLÈTE SON COLIS
 *
 * ── Pourquoi cet écran existe ────────────────────────────────────────────
 *
 * L'agent de Foshan enregistre ce qu'il a sous les yeux : un carton, un nom,
 * un numéro dicté au téléphone. Il ne sait pas ce qu'il y a dedans, et il
 * n'a pas à le deviner. Le destinataire, lui, le sait — c'est lui qui a
 * commandé.
 *
 * Aujourd'hui cette information n'arrive jamais, ou par téléphone à
 * l'arrivée, quand un douanier la réclame et que tout le monde attend. La
 * saisir depuis l'application la rend disponible AVANT, et c'est tout
 * l'intérêt.
 *
 * ── Ce que le client ne trouve pas ici, et pourquoi ──────────────────────
 *
 * Ni poids, ni volume, ni statut, ni conteneur, ni prix. Ce sont des
 * CONSTATS d'exploitation : ils se mesurent à l'entrepôt, avec une balance
 * et un mètre. Les ouvrir à la saisie donnerait un colis qui se décrit
 * lui-même, et un litige le jour où le chiffre saisi ne correspond pas au
 * carton. Le serveur refuse d'ailleurs ces champs — l'interface ne fait que
 * ne pas les proposer.
 *
 * La valeur payée au fournisseur n'entre pas dans le calcul du prix, qui se
 * fait au mètre cube ou au kilo. Un client ne peut donc pas faire baisser
 * sa facture en écrivant un chiffre plus petit : c'est ce qui rend ce champ
 * sûr à ouvrir, et c'est la seule raison pour laquelle il l'est.
 */
export default function CompleteParcelScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getParcel, updateParcelDetails } = useApp();

  const parcel = getParcel(String(id));

  const [product, setProduct] = useState(parcel?.productName ?? '');
  const [description, setDescription] = useState(parcel?.description ?? '');
  const [quantity, setQuantity] = useState(String(parcel?.quantity ?? 1));
  const [price, setPrice] = useState(parcel?.declaredCost ? String(parcel.declaredCost) : '');
  const [photos, setPhotos] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const quantityValue = Number(quantity.replace(',', '.')) || 0;
  const priceValue = price.trim() === '' ? null : Number(price.replace(',', '.'));

  /**
   * Ce qui a réellement changé, et rien d'autre.
   *
   * Le serveur n'écrit que les champs transmis : envoyer les quatre à
   * chaque fois écraserait une description saisie ailleurs par une valeur
   * que le client n'a jamais touchée.
   */
  const changes = useMemo(() => {
    const next: Record<string, unknown> = {};

    if (product.trim() && product.trim() !== (parcel?.productName ?? '')) next.produit = product.trim();
    if (description.trim() !== (parcel?.description ?? '')) next.description = description.trim();
    if (quantityValue >= 1 && quantityValue !== parcel?.quantity) next.quantite = quantityValue;
    if (priceValue !== null && priceValue >= 0 && priceValue !== parcel?.declaredCost) next.prix = priceValue;

    return next;
  }, [product, description, quantityValue, priceValue, parcel]);

  const hasChanges = Object.keys(changes).length > 0 || photos.length > 0;

  if (!parcel) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('completeTitle')} back />
        <View style={styles.content}>
          <Card>
            <Text style={{ color: c.textMuted }}>{t('parcelNotFound')}</Text>
          </Card>
        </View>
      </View>
    );
  }

  const submit = async () => {
    if (!hasChanges || loading) return;

    setLoading(true);
    setError(null);
    setNotice(null);

    // Les photos partent d'abord au serveur : ce sont des adresses
    // publiques qui doivent arriver au colis, jamais des `file:///` locaux
    // que seul ce téléphone sait ouvrir.
    const depot = photos.length ? await uploadPhotos(photos, parcel.reference) : null;

    const result = await updateParcelDetails(parcel.id, {
      ...changes,
      ...(depot && depot.urls.length ? { photos: depot.urls } : {}),
    });

    setLoading(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    if (depot && depot.failed > 0) {
      // Le descriptif est enregistré, mais des photos manquent : le dire
      // plutôt que d'annoncer une réussite pleine.
      setNotice(t('photosFailed', { count: depot.failed }));
      setPhotos([]);
      return;
    }

    router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('completeTitle')} subtitle={parcel.reference} back />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Card>
            <View style={styles.introRow}>
              <Ionicons name="information-circle-outline" size={18} color={c.primary} />
              <Text style={[styles.intro, { color: c.text }]}>{t('completeIntro')}</Text>
            </View>
          </Card>

          <View style={{ height: Spacing.lg }} />

          <SectionTitle title={t('productDescription')} icon="document-text-outline" />
          <Card>
            <TextField
              label={t('productName')}
              value={product}
              onChangeText={setProduct}
              placeholder={t('declareProductHint')}
              autoCapitalize="sentences"
            />

            <TextField
              label={t('completeDetail')}
              value={description}
              onChangeText={setDescription}
              placeholder={t('completeDetailHint')}
              multiline
              numberOfLines={3}
              autoCapitalize="sentences"
              containerStyle={{ marginBottom: Spacing.lg }}
            />

            <TextField
              label={t('quantity')}
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="number-pad"
            />

            <TextField
              label={t('declaredCost')}
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              placeholder="0"
              containerStyle={{ marginBottom: Spacing.sm }}
            />
            <Text style={[styles.hint, { color: c.textMuted }]}>{t('completeValueHint')}</Text>
          </Card>

          <View style={{ height: Spacing.lg }} />

          <SectionTitle title={t('photos')} icon="images-outline" />
          <Card>
            <Text style={[styles.hint, { color: c.textMuted, marginBottom: Spacing.md }]}>
              {t('completePhotosHint')}
            </Text>
            <PhotoPicker photos={photos} onChange={setPhotos} max={6} />
          </Card>

          {error ? (
            <View style={[styles.alert, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="alert-circle" size={16} color={c.accent} />
              <Text style={[styles.alertText, { color: c.accent }]}>{error}</Text>
            </View>
          ) : null}

          {notice ? (
            <View style={[styles.alert, { backgroundColor: c.primarySoft }]}>
              <Ionicons name="information-circle" size={16} color={c.primary} />
              <Text style={[styles.alertText, { color: c.primary }]}>{notice}</Text>
            </View>
          ) : null}

          <Button
            label={t('completeSubmit')}
            variant="accent"
            size="lg"
            loading={loading}
            disabled={!hasChanges}
            onPress={submit}
            style={{ marginTop: Spacing.xl }}
          />

          {/* Ce que l'agence constate, et que le client ne saisit pas */}
          <Text style={[styles.footnote, { color: c.textMuted }]}>{t('completeNotEditable')}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  introRow: { flexDirection: 'row', alignItems: 'flex-start' },
  intro: { flex: 1, fontSize: FontSize.sm, lineHeight: 21, marginLeft: Spacing.sm },

  hint: { fontSize: FontSize.xs, lineHeight: 18 },
  footnote: { fontSize: FontSize.xs, lineHeight: 18, marginTop: Spacing.lg, textAlign: 'center' },

  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  alertText: { flex: 1, fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm },
});
