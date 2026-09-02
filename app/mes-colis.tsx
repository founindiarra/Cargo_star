import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n, type Language } from '@/i18n';
import { ApiError, guestApi, type GuestParcel } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { STATUS_COLOR } from '@/lib/status';
import type { ParcelStatus } from '@/types/parcel';

/**
 * SUIVI PAR NUMÉRO DE TÉLÉPHONE — SANS COMPTE
 *
 * Beaucoup de destinataires ne créeront jamais de compte. Ils ont commandé
 * une fois, ils attendent un carton, et l'inscription est un mur devant une
 * question simple : « c'est arrivé ? ». Cet écran répond à cette question
 * avec la seule chose qu'ils ont déjà donnée à l'agence — leur numéro.
 *
 * Ce qu'il montre est délibérément pauvre : référence, étape, ville,
 * conteneur, dates. Pas de montant, pas de photo, pas de solde. Un numéro de
 * téléphone n'est pas un mot de passe, et le serveur ne renvoie ici que ce
 * qui peut être lu par-dessus une épaule sans conséquence. C'est pour cette
 * raison que l'écran n'ouvre aucune fiche détaillée : il n'y en a pas à
 * ouvrir, et la porte de sortie est la création d'un compte.
 *
 * L'invitation à s'inscrire, en bas, n'est pas un argumentaire : elle dit ce
 * que le compte apporte de plus, et le compte retrouvera ces mêmes colis
 * tout seul — c'est le même numéro qui les rattache.
 */
export default function GuestParcelsScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();

  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** `null` tant qu'aucune recherche n'a abouti — distinct d'un résultat vide */
  const [parcels, setParcels] = useState<GuestParcel[] | null>(null);
  const [searched, setSearched] = useState('');

  const search = async () => {
    const entry = phone.trim();
    if (!entry) return;

    setLoading(true);
    setError(null);

    try {
      const found = await guestApi.lookup(entry);
      setParcels(found);
      setSearched(entry);
    } catch (e) {
      // Le message du serveur est déjà écrit pour un client : trop de
      // recherches, numéro incomplet, serveur injoignable. Le réécrire ici
      // ferait deux textes à tenir à jour pour la même situation.
      setError(e instanceof ApiError ? e.message : t('guestLookupFailed'));
      setParcels(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader
        title={t('guestLookupTitle')}
        subtitle={t('guestLookupSub')}
        back
        backHref="/(auth)/welcome"
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card>
          <TextField
            label={t('phone')}
            icon="call-outline"
            value={phone}
            onChangeText={setPhone}
            placeholder="07 01 03 40"
            keyboardType="phone-pad"
            autoComplete="tel"
            returnKeyType="search"
            onSubmitEditing={search}
            containerStyle={{ marginBottom: Spacing.md }}
          />

          <Text style={[styles.hint, { color: c.textMuted }]}>{t('guestLookupHint')}</Text>

          <Button
            label={t('guestLookupAction')}
            icon="search"
            variant="accent"
            loading={loading}
            onPress={search}
            style={{ marginTop: Spacing.lg }}
          />

          {error ? (
            <View style={[styles.error, { backgroundColor: c.isDark ? 'rgba(220,38,38,0.16)' : '#FEF2F2' }]}>
              <Ionicons name="alert-circle" size={16} color={Palette.red} />
              <Text style={[styles.errorText, { color: Palette.red }]}>{error}</Text>
            </View>
          ) : null}
        </Card>

        {parcels !== null ? (
          parcels.length === 0 ? (
            <View style={{ marginTop: Spacing.xl }}>
              <EmptyState
                icon="search-outline"
                title={t('guestLookupNone')}
                subtitle={t('guestLookupNoneSub')}
              />
            </View>
          ) : (
            <>
              <Text style={[styles.count, { color: c.textMuted }]}>
                {t('guestLookupCount', { count: parcels.length, phone: searched })}
              </Text>

              {parcels.map((p) => (
                <GuestParcelCard key={p.reference} parcel={p} lang={lang} />
              ))}
            </>
          )
        ) : null}

        {/* L'inscription : ce que le compte ajoute, et rien d'autre */}
        <Card style={{ marginTop: Spacing.xl, backgroundColor: c.primarySoft, borderColor: 'transparent' }}>
          <View style={styles.inviteRow}>
            <Ionicons name="person-add-outline" size={18} color={c.primary} />
            <Text style={[styles.inviteTitle, { color: c.primary }]}>{t('guestUpgradeTitle')}</Text>
          </View>
          <Text style={[styles.inviteText, { color: c.text }]}>{t('guestUpgradeText')}</Text>
          <Button
            label={t('signUp')}
            variant="primary"
            size="md"
            onPress={() => router.push('/(auth)/register')}
            style={{ marginTop: Spacing.lg }}
          />
        </Card>
      </ScrollView>
    </View>
  );
}

/**
 * Un colis, tel qu'un invité le voit.
 *
 * Volontairement différent de `ParcelCard` : celle-ci affiche un montant et
 * mène à une fiche. Réutiliser le composant aurait obligé à rendre chacun de
 * ses champs facultatif, et un jour l'un d'eux serait revenu.
 */
function GuestParcelCard({ parcel, lang }: { parcel: GuestParcel; lang: Language }) {
  const c = useTheme();
  const { t } = useI18n();

  /*
   * La couleur de l'étape, quand on la connaît.
   *
   * Le statut arrive du serveur comme une chaîne : c'est lui qui fait
   * autorité sur le cycle de vie, et il pourrait en ajouter une étape avant
   * que l'application ne soit remise à jour. On ne colorie donc que ce qui
   * figure dans la table, et le reste tombe sur la teinte neutre plutôt que
   * sur du `undefined` qui ferait un fond transparent.
   */
  const tone = STATUS_COLOR[parcel.status as ParcelStatus] ?? {
    fg: c.primary,
    bg: c.primarySoft,
  };

  const rows: { label: string; value: string }[] = [];

  if (parcel.destinationCity) rows.push({ label: t('destination'), value: parcel.destinationCity });
  if (parcel.containerNumber) rows.push({ label: t('shipContainer'), value: parcel.containerNumber });
  if (parcel.carrierName) rows.push({ label: t('shipCarrier'), value: parcel.carrierName });

  // La date la plus utile est celle de l'étape où en est le colis : une
  // arrivée constatée prime sur une arrivée annoncée, qui prime sur un
  // départ. Les empiler toutes ferait quatre lignes pour une seule question.
  if (parcel.collectedAt) rows.push({ label: t('statusCollected'), value: formatDate(parcel.collectedAt, lang) });
  else if (parcel.arrivedAt) rows.push({ label: t('shipRealArrival'), value: formatDate(parcel.arrivedAt, lang) });
  else if (parcel.eta) rows.push({ label: t('shipEta'), value: formatDate(parcel.eta, lang) });
  else if (parcel.etd) rows.push({ label: t('scheduledDeparture'), value: formatDate(parcel.etd, lang) });

  return (
    <Card style={{ marginBottom: Spacing.md }}>
      <View style={styles.cardTop}>
        <Text style={[styles.reference, { color: c.text }]}>{parcel.reference}</Text>
        <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
          <Text style={[styles.statusText, { color: tone.fg }]}>{parcel.statusLabel}</Text>
        </View>
      </View>

      <Text style={[styles.product, { color: c.textMuted }]} numberOfLines={2}>
        {parcel.productName}
        {parcel.quantity > 1 ? ` · ×${parcel.quantity}` : ''}
      </Text>

      <Text style={[styles.recipient, { color: c.textMuted }]}>
        {t('recipient')} : {parcel.recipientName}
      </Text>

      {rows.length ? (
        <View style={[styles.rows, { borderTopColor: c.border }]}>
          {rows.map((r) => (
            <View key={r.label} style={styles.row}>
              <Text style={[styles.rowLabel, { color: c.textMuted }]}>{r.label}</Text>
              <Text style={[styles.rowValue, { color: c.text }]}>{r.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {parcel.containerNumber ? (
        <View style={styles.trackLink}>
          <Ionicons name="navigate-outline" size={14} color={c.accent} />
          <Text style={[styles.trackText, { color: c.accent }]}>Connectez-vous pour voir l’ETA et la position dans Cargo Star</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge, flexGrow: 1 },

  hint: { fontSize: FontSize.xs, lineHeight: 18 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  errorText: { flex: 1, fontSize: FontSize.sm, fontWeight: '600', marginLeft: Spacing.sm },

  count: { fontSize: FontSize.sm, fontWeight: '600', marginTop: Spacing.xl, marginBottom: Spacing.md },

  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reference: { fontSize: FontSize.base, fontWeight: '800', letterSpacing: 0.4 },
  statusPill: { paddingHorizontal: Spacing.md, paddingVertical: 4, borderRadius: Radius.pill },
  statusText: { fontSize: FontSize.xs, fontWeight: '700' },

  product: { fontSize: FontSize.sm, marginTop: 6, fontWeight: '600' },
  recipient: { fontSize: FontSize.xs, marginTop: 4 },

  rows: { marginTop: Spacing.md, paddingTop: Spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  rowLabel: { fontSize: FontSize.xs },
  rowValue: { fontSize: FontSize.xs, fontWeight: '700' },

  trackLink: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md },
  trackText: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 5 },

  inviteRow: { flexDirection: 'row', alignItems: 'center' },
  inviteTitle: { fontSize: FontSize.base, fontWeight: '800', marginLeft: Spacing.sm },
  inviteText: { fontSize: FontSize.sm, lineHeight: 21, marginTop: Spacing.sm },
});
