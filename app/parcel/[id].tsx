import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavyHeader } from '@/components/cargo/header';
import { PaymentSummary } from '@/components/cargo/payment-badge';
import { ParcelTimeline } from '@/components/cargo/parcel-timeline';
import { PhotoStrip } from '@/components/cargo/photo-picker';
import { PricingCard } from '@/components/cargo/pricing-card';
import { ShippingCard } from '@/components/cargo/shipping-card';
import { QRBlock } from '@/components/cargo/qr-code';
import { ModeBadge, StatusBadge } from '@/components/cargo/status-badge';
import { Button, Card, EmptyState, Field, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDate, formatNumber } from '@/lib/format';
import { parcelsApi, type ApiShipping } from '@/lib/api';
import { shareDocument } from '@/lib/documents';
import { isUnpriced, parcelFromApi } from '@/lib/parcel-adapter';
import { qrPayload } from '@/lib/references';
import type { Parcel } from '@/types/parcel';
import { useApp } from '@/store/app-store';

type Tab = 'tracking' | 'details' | 'billing';

export default function ParcelDetailScreen() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { getParcel, trackedReferences, trackReference, untrackReference, session } = useApp();

  const { id } = useLocalSearchParams<{ id: string }>();
  const local = getParcel(String(id));

  /*
   * Repli sur l'API commune.
   *
   * Un colis annoncé par le client depuis l'application vit en base, pas
   * dans le store : sans ce repli, ouvrir sa fiche afficherait « aucun
   * résultat » alors qu'il vient d'être créé sous ses yeux.
   *
   * `colis/mes` est la route de son espace : elle ne rend que SES colis, et
   * les rend déjà à la forme du modèle métier.
   */
  const [remote, setRemote] = useState<Parcel | null>(null);
  const [lookingUp, setLookingUp] = useState(!local);

  useEffect(() => {
    if (local || !id) {
      setLookingUp(false);
      return;
    }

    let vivant = true;
    setLookingUp(true);

    parcelsApi
      .mine()
      .then((liste) => {
        if (!vivant) return;
        const trouve = liste.map(parcelFromApi).find((p) => String(p.id) === String(id)) ?? null;
        setRemote(trouve);
      })
      .catch(() => {
        if (vivant) setRemote(null);
      })
      .finally(() => {
        if (vivant) setLookingUp(false);
      });

    return () => {
      vivant = false;
    };
  }, [id, local]);

  const parcel = local ?? remote;
  const [tab, setTab] = useState<Tab>('tracking');
  const [busy, setBusy] = useState(false);

  /*
   * Le volet maritime vient de l'API commune, pas du store : l'armateur et
   * le conteneur sont saisis par l'agent, depuis l'un ou l'autre Dashboard.
   *
   * L'échec est silencieux et laisse `null` — un colis sans conteneur, ou
   * un serveur momentanément injoignable, ne doit pas empêcher de consulter
   * le reste de la fiche.
   */
  const [shipping, setShipping] = useState<ApiShipping | null>(null);

  useEffect(() => {
    let vivant = true;
    if (!id) return;


    parcelsApi
      .tracking(String(id))
      .then((suivi) => {
        if (!vivant) return;
        setShipping({
          carrier: suivi.armateur?.id ?? null,
          carrierName: suivi.armateur?.nom ?? null,
          containerNumber: suivi.conteneur,
          eta: suivi.eta,
          etaSource: suivi.eta_source,
          arrivedAt: suivi.arrivee_reelle,
          trackingUrl: suivi.tracking_url,
        });
      })
      .catch(() => {
        if (vivant) setShipping(null);
      });

    return () => {
      vivant = false;
    };
  }, [id]);

  if (!parcel && lookingUp) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('parcelDetail')} back />
        <View style={styles.loading}>
          <ActivityIndicator color={c.primary} />
          <Text style={[styles.note, { color: c.textMuted }]}>{t('loading')}</Text>
        </View>
      </View>
    );
  }

  if (!parcel) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('parcelDetail')} back />
        <EmptyState
          icon="alert-circle-outline"
          title={t('noResults')}
          subtitle={t('noResultsSub')}
          action={t('back')}
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        />
      </View>
    );
  }

  /*
   * Un colis annoncé par le client n'a pas encore de tarification : ses
   * mesures sont constatées à l'entrepôt, et le serveur renvoie donc
   * `pricing: null` plutôt qu'un total calculé sur des dimensions
   * inconnues. L'écran doit savoir l'afficher — un tiret, pas un zéro qui
   * se lirait comme « gratuit ».
   */
  const pricing = isUnpriced(parcel) ? null : parcel.pricing;

  const origin = agencyById(parcel.originAgencyId);
  const destination = agencyById(parcel.destinationAgencyId);
  const linkedToMe =
    session.kind === 'client' &&
    parcel.recipient.kind === 'account' &&
    parcel.recipient.accountId === session.accountId;
  const tracked = trackedReferences.includes(parcel.reference);

  // Seule la facture est proposée au client ; l'étiquette à coller relève
  // du Dashboard Agent.
  const document = async (kind: 'invoice' | 'receipt') => {
    setBusy(true);
    try {
      await shareDocument(kind, parcel, origin, destination);
    } catch {
      Alert.alert(t('documentError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={parcel.reference} subtitle={parcel.productName || parcel.description} back compact>
        <View style={styles.headerBadges}>
          <StatusBadge status={parcel.status} />
          <View style={{ width: Spacing.sm }} />
          <ModeBadge mode={parcel.mode} />
          <Text style={styles.headerAmount}>
            {pricing ? formatCurrency(pricing.total, lang) : t('pending')}
          </Text>
        </View>
      </NavyHeader>

      {/* Onglets */}
      <View style={[styles.tabs, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        {(
          [
            ['tracking', t('lifecycle')],
            ['details', t('generalInfo')],
            ['billing', t('payment')],
          ] as [Tab, string][]
        ).map(([key, label]) => {
          const active = tab === key;
          return (
            <Text
              key={key}
              suppressHighlighting
              onPress={() => setTab(key)}
              style={[
                styles.tab,
                { color: active ? c.primary : c.textMuted, borderBottomColor: active ? c.accent : 'transparent' },
              ]}>
              {label}
            </Text>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.huge }]}
        showsVerticalScrollIndicator={false}>
        {tab === 'tracking' ? (
          <>
            <Card style={{ marginBottom: Spacing.xl }}>
              {/*
                Les deux dates d'arrivée s'affichent DANS la frise, sous
                l'étape « Arrivée » : c'est là qu'on les cherche.
              */}
              <ParcelTimeline parcel={parcel} shipping={shipping} />
            </Card>

            {/*
              Conteneur et accès au suivi du navire : la suite logique de la
              frise, au même endroit que le suivi.
            */}
            <ShippingCard parcelId={parcel.id} shipping={shipping} />

            {!linkedToMe ? (
              <Button
                label={tracked ? t('trackedParcel') : t('trackThisParcel')}
                icon={tracked ? 'bookmark' : 'bookmark-outline'}
                variant={tracked ? 'outline' : 'accent'}
                onPress={() => (tracked ? untrackReference(parcel.reference) : trackReference(parcel.reference))}
              />
            ) : null}
            <Text style={[styles.note, { color: c.textMuted }]}>
              {linkedToMe ? `${t('recipientAccount')} · ${parcel.recipient.accountId}` : t('trackNotice')}
            </Text>
          </>
        ) : null}

        {tab === 'details' ? (
          <>
            <SectionTitle title={t('generalInfo')} icon="information-circle-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              <View style={styles.grid}>
                <Field label={t('reference')} value={parcel.reference} icon="pricetag-outline" mono />
                <Field label={t('quantity')} value={String(parcel.quantity)} icon="cube-outline" />
              </View>
              {parcel.productName ? (
                <View style={styles.grid}>
                  <Field label={t('productName')} value={parcel.productName} icon="bag-handle-outline" />
                  <Field
                    label={t('declaredCost')}
                    value={formatCurrency(parcel.declaredCost, lang)}
                    icon="cash-outline"
                  />
                </View>
              ) : (
                <View style={styles.grid}>
                  <Field
                    label={t('declaredCost')}
                    value={formatCurrency(parcel.declaredCost, lang)}
                    icon="cash-outline"
                  />
                  <Field
                    label={pricing?.unit === 'kg' ? t('weight') : t('volume')}
                    value={
                      pricing
                        ? `${formatNumber(pricing.measure, lang, 2)} ${pricing.unit === 'kg' ? 'kg' : 'CBM'}`
                        : t('pending')
                    }
                    icon="albums-outline"
                  />
                </View>
              )}
              <View style={[styles.grid, { marginBottom: -Spacing.lg }]}>
                <Field label={t('origin')} value={origin ? `${origin.city}, ${origin.country}` : '—'} icon="business-outline" />
                <Field
                  label={t('destination')}
                  value={destination ? `${destination.city}, ${destination.country}` : '—'}
                  icon="location-outline"
                />
              </View>
            </Card>

            <SectionTitle title={t('productDescription')} icon="document-text-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              <Text style={[styles.description, { color: c.text }]}>{parcel.description}</Text>

              {/*
                Compléter le descriptif — réservé au destinataire, et fermé
                une fois le colis retiré. L'agent de Foshan a enregistré un
                carton, un nom et un numéro : ce qu'il y a dedans, seul le
                client le sait, et c'est ici qu'il le dit.
              */}
              {session.kind === 'client' && parcel.status !== 'collected' ? (
                <Button
                  label={t('completeAction')}
                  variant="outline"
                  icon="create-outline"
                  onPress={() =>
                    router.push({ pathname: '/parcel/completer', params: { id: parcel.id } })
                  }
                  style={{ marginTop: Spacing.lg }}
                />
              ) : null}
            </Card>

            <SectionTitle title={t('photos')} icon="images-outline" />
            <View style={{ marginBottom: Spacing.xl }}>
              <PhotoStrip photos={parcel.photos} />
            </View>

            <SectionTitle title={t('recipient')} icon="person-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              <View style={styles.grid}>
                <Field label={t('recipient')} value={parcel.recipient.name} icon="person-outline" />
                <Field label={t('phone')} value={parcel.recipient.phone || '—'} icon="call-outline" mono />
              </View>
              <View style={[styles.grid, { marginBottom: -Spacing.lg }]}>
                <Field
                  label={t('recipientAccount')}
                  value={parcel.recipient.kind === 'account' ? parcel.recipient.accountId ?? '—' : t('recipientGuest')}
                  icon="id-card-outline"
                />
                <Field label={t('createdOn')} value={formatDate(parcel.createdAt, lang)} icon="calendar-outline" />
              </View>
              {parcel.recipient.kind === 'guest' ? (
                <View style={[styles.guestNote, { backgroundColor: c.surfaceAlt }]}>
                  <Ionicons name="information-circle-outline" size={14} color={c.primary} />
                  <Text style={[styles.guestText, { color: c.textMuted }]}>{t('recipientGuestNotice')}</Text>
                </View>
              ) : null}
            </Card>

            <SectionTitle title={t('trackingCode')} icon="qr-code-outline" />
            <Card style={{ alignItems: 'center', marginBottom: Spacing.xl }}>
              <QRBlock
                value={qrPayload(parcel.reference)}
                reference={parcel.trackingCode}
                caption={t('qrCaption')}
              />
            </Card>
          </>
        ) : null}

        {tab === 'billing' ? (
          <>
            <SectionTitle title={t('payment')} icon="card-outline" />
            <View style={{ marginBottom: Spacing.xl }}>
              <PaymentSummary payment={parcel.payment} />
            </View>

            <SectionTitle title={t('paymentHistory')} icon="receipt-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              {parcel.payment.entries.length ? (
                parcel.payment.entries.map((e, i) => (
                  <View
                    key={e.id}
                    style={[
                      styles.payRow,
                      { borderBottomColor: c.border, borderBottomWidth: i === parcel.payment.entries.length - 1 ? 0 : StyleSheet.hairlineWidth },
                    ]}>
                    <View style={[styles.payIcon, { backgroundColor: c.primarySoft }]}>
                      <Ionicons name="cash-outline" size={15} color={c.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.payMethod, { color: c.text }]}>
                        {t(
                          (
                            {
                              cash: 'methodCash',
                              mobile_money: 'methodMobile',
                              transfer: 'methodTransfer',
                              card: 'methodCard',
                            } as const
                          )[e.method],
                        )}
                      </Text>
                      <Text style={[styles.payDate, { color: c.textMuted }]}>
                        {formatDate(e.date, lang)}
                        {e.agentName ? ` · ${e.agentName}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.payAmount, { color: '#15803D' }]}>
                      {formatCurrency(e.amount, lang)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.note, { color: c.textMuted, marginTop: 0 }]}>{t('noPayments')}</Text>
              )}
            </Card>

            <SectionTitle title={t('pricingTitle')} icon="calculator-outline" />
            <View style={{ marginBottom: Spacing.xl }}>
              {pricing ? (
                <PricingCard pricing={pricing} />
              ) : (
                <Card>
                  <Text style={[styles.note, { color: c.textMuted, marginTop: 0 }]}>
                    {t('statusAwaitingHint')}
                  </Text>
                </Card>
              )}
            </View>

            {/*
              Documents du client : la facture, et elle seule.

              L'étiquette à coller est un document d'exploitation — elle
              s'imprime en agence, au moment de la prise en charge. Elle reste
              disponible pour le personnel depuis le Dashboard Agent
              (`app/agent/parcel/[id].tsx`) ; elle n'a pas sa place dans le
              compte d'un client, qui ne colle rien lui-même.
            */}
            <SectionTitle title={t('documents')} icon="document-outline" />
            <Card>
              <Button
                label={t('invoicePdf')}
                icon="receipt-outline"
                variant="primary"
                loading={busy}
                onPress={() => document('invoice')}
              />
              {/*
                Le reçu d'expédition : ce que le client conserve. Il porte le
                conteneur et les deux dates d'arrivée, là où la facture ne
                porte que les montants.
              */}
              <Button
                label={t('receiptPdf')}
                icon="document-text-outline"
                variant="outline"
                loading={busy}
                onPress={() => document('receipt')}
                style={{ marginTop: Spacing.md }}
              />
            </Card>
          </>
        ) : null}

        <Button
          label={t('support')}
          icon="help-buoy-outline"
          variant="ghost"
          onPress={() => router.push({ pathname: '/support', params: { parcel: parcel.id } })}
          style={{ marginTop: Spacing.xl }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  headerBadges: { flexDirection: 'row', alignItems: 'center' },
  headerAmount: {
    marginLeft: 'auto',
    color: Palette.white,
    fontSize: FontSize.md,
    fontWeight: '800',
  },

  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, ...Shadow.sm },
  tab: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: Spacing.md,
    fontSize: FontSize.sm,
    fontWeight: '700',
    borderBottomWidth: 3,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  description: { fontSize: FontSize.base, lineHeight: 22 },
  note: { fontSize: FontSize.xs, marginTop: Spacing.md, lineHeight: 17, textAlign: 'center' },

  guestNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginTop: Spacing.sm,
  },
  guestText: { fontSize: FontSize.xs, marginLeft: 6, flex: 1, lineHeight: 17 },

  payRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md },
  payIcon: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  payMethod: { fontSize: FontSize.sm, fontWeight: '700' },
  payDate: { fontSize: FontSize.xs, marginTop: 1 },
  payAmount: { fontSize: FontSize.base, fontWeight: '800' },
});
