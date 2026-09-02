import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PhotoPicker } from '@/components/cargo/photo-picker';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { ApiError, parcelsApi } from '@/lib/api';
import { uploadPhotos } from '@/lib/photos';
import { useApp } from '@/store/app-store';

/**
 * Déclaration d'un colis par le client.
 *
 * Quatre champs, et pas un de plus : le produit, la quantité, ce qu'il l'a
 * payé, et une photo. C'est tout ce qu'un client sait au moment où il
 * commande — le poids, le volume, l'agence et le tarif sont constatés à
 * l'entrepôt, par quelqu'un qui a le carton devant lui.
 *
 * Le colis naît « À recevoir » : il existe dans son suivi, mais rien n'est
 * encore entre nos mains. L'agent le fera passer en « Reçu » quand il le
 * constatera.
 */
export default function DeclareParcelScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const { session, refresh } = useApp();

  const [product, setProduct] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ reference: string; photosFailed: number } | null>(null);

  const quantityValue = Number.parseInt(quantity, 10);
  const priceValue = Number.parseFloat(price.replace(',', '.'));

  const canSubmit =
    product.trim().length > 1 &&
    Number.isFinite(quantityValue) &&
    quantityValue >= 1 &&
    Number.isFinite(priceValue) &&
    priceValue >= 0 &&
    !loading;

  // Un invité n'a pas de compte auquel rattacher le colis.
  if (session.kind !== 'client' && session.kind !== 'staff') {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('declareTitle')} subtitle={t('declareSub')} back />
        <View style={styles.content}>
          <Card>
            <View style={styles.row}>
              <Ionicons name="lock-closed" size={16} color={c.accent} />
              <Text style={[styles.locked, { color: c.text }]}>{t('declareNeedsAccount')}</Text>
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

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      /*
       * Les photos partent d'abord sur le serveur.
       *
       * `PhotoPicker` rend des adresses locales — `file:///…` — qui ne
       * désignent un fichier que sur ce téléphone. Elles étaient envoyées
       * telles quelles : la déclaration semblait porter une photo, et
       * l'agent de Foshan ouvrait un lien mort. On téléverse donc, et on
       * n'envoie que les adresses publiques.
       */
      const depot = await uploadPhotos(photos);

      const colis = await parcelsApi.declare({
        produit: product.trim(),
        quantite: quantityValue,
        prix: priceValue,
        photos: depot.urls,
      });

      // Le colis existe en base : la liste du client doit le montrer sans
      // attendre une réouverture de l'application.
      void refresh();

      setDone({
        reference: String((colis as { reference?: string }).reference ?? ''),
        photosFailed: depot.failed,
      });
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

  /* — Confirmation — */
  if (done) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('declareTitle')} subtitle={t('declareSub')} back={false} />
        <ScrollView contentContainerStyle={styles.content}>
          <Card>
            <View style={styles.row}>
              <Ionicons name="checkmark-circle" size={20} color="#15803D" />
              <Text style={[styles.doneTitle, { color: c.text }]}>{t('declareDone')}</Text>
            </View>

            <Text style={[styles.reference, { color: c.primary }]} selectable>
              {done.reference}
            </Text>
            <Text style={[styles.hint, { color: c.textMuted }]}>{t('declareDoneHint')}</Text>

            {/* Une photo qui n'est pas passée doit se dire : le client la
                croirait jointe, et l'agent ne la verrait jamais. */}
            {done.photosFailed > 0 ? (
              <Text style={[styles.hint, { color: c.accent, marginTop: Spacing.sm }]}>
                {t('photosFailed', { count: done.photosFailed })}
              </Text>
            ) : null}

            <Button
              label={t('seeParcel')}
              variant="primary"
              icon="cube-outline"
              onPress={() => router.replace('/(tabs)')}
              style={{ marginTop: Spacing.lg }}
            />
            <Button
              label={t('declareAnother')}
              variant="outline"
              icon="add-outline"
              onPress={() => {
                setDone(null);
                setProduct('');
                setQuantity('1');
                setPrice('');
                setPhotos([]);
              }}
              style={{ marginTop: Spacing.md }}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('declareTitle')} subtitle={t('declareSub')} back />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.intro, { color: c.textMuted }]}>{t('declareIntro')}</Text>

          <TextField
            label={t('productName')}
            icon="bag-handle-outline"
            value={product}
            onChangeText={(v) => {
              setProduct(v);
              setError(null);
            }}
            placeholder={t('declareProductHint')}
          />
          <FieldError message={fieldErrors.produit} />

          <TextField
            label={t('quantity')}
            icon="cube-outline"
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
            placeholder="1"
          />
          <FieldError message={fieldErrors.quantite} />

          <TextField
            label={t('declaredCost')}
            icon="cash-outline"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <FieldError message={fieldErrors.prix} />
          <Text style={[styles.note, { color: c.textMuted }]}>{t('declarePriceHint')}</Text>

          <SectionTitle title={t('photos')} icon="images-outline" />
          <View style={{ marginBottom: Spacing.lg }}>
            <PhotoPicker photos={photos} onChange={setPhotos} max={4} />
          </View>
          <Text style={[styles.note, { color: c.textMuted }]}>{t('declarePhotoHint')}</Text>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="alert-circle" size={15} color={c.accent} />
              <Text style={[styles.errorText, { color: c.accent }]}>{error}</Text>
            </View>
          ) : null}

          <Button
            label={t('declareSubmit')}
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

function FieldError({ message }: { message?: string }) {
  const c = useTheme();
  if (!message) return null;

  return <Text style={[styles.fieldError, { color: c.accent }]}>{message}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  intro: { fontSize: FontSize.sm, lineHeight: 20, marginBottom: Spacing.xl },
  note: { fontSize: FontSize.xs, lineHeight: 17, marginTop: -Spacing.sm, marginBottom: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center' },
  locked: { fontSize: FontSize.base, fontWeight: '600', marginLeft: Spacing.sm, flex: 1 },
  doneTitle: { fontSize: FontSize.md, fontWeight: '800', marginLeft: Spacing.sm },
  reference: { fontSize: FontSize.xl, fontWeight: '800', marginTop: Spacing.md, letterSpacing: 1 },
  hint: { fontSize: FontSize.sm, lineHeight: 19, marginTop: Spacing.sm },
  fieldError: { fontSize: FontSize.xs, marginTop: -Spacing.md, marginBottom: Spacing.md },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: Spacing.md,
    marginTop: Spacing.lg,
  },
  errorText: { fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm, flex: 1 },
});
