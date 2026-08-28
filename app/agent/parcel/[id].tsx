import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelTimeline } from '@/components/cargo/parcel-timeline';
import { PaymentSummary } from '@/components/cargo/payment-badge';
import { PhotoPicker } from '@/components/cargo/photo-picker';
import { PricingCard } from '@/components/cargo/pricing-card';
import { QRBlock } from '@/components/cargo/qr-code';
import { ModeBadge, StatusBadge } from '@/components/cargo/status-badge';
import { Sheet } from '@/components/cargo/sheet';
import { parcelsApi, type ApiShipping } from '@/lib/api';
import { TransportSheet } from '@/components/cargo/transport-sheet';
import { Button, Card, EmptyState, Field, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { printDocument, shareDocument } from '@/lib/documents';
import { formatCurrency, formatDate } from '@/lib/format';
import { isUnpriced } from '@/lib/parcel-adapter';
import { qrPayload } from '@/lib/references';
import { STATUS_HINT_KEY, STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import type { AgentPermission } from '@/types/agent';
import type { ParcelStatus, PaymentMethod } from '@/types/parcel';
import { lifecycleFor, nextStatus } from '@/types/parcel';

export default function AgentParcelScreen() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const {
    agent,
    getParcel,
    updateStatus,
    recordPayment,
    setParcelDiscount,
    setParcelManualTotal,
    addParcelPhotos,
    can,
  } = useApp();

  const { id, scanned } = useLocalSearchParams<{ id: string; scanned?: string }>();
  const parcel = getParcel(String(id));

  const [toast, setToast] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [transportOpen, setTransportOpen] = useState(false);

  /*
   * Volet maritime du colis.
   *
   * Il vient de l'API commune, pas du store local : c'est la même ligne que
   * celle du Dashboard Web, et un conteneur saisi ici s'y retrouve. On le
   * garde en état local pour rafraîchir la carte sans recharger l'écran.
   */
  const [shipping, setShipping] = useState<ApiShipping | null>(null);

  useEffect(() => {
    if (!parcel) return;

    parcelsApi
      .tracking(parcel.id)
      .then((suivi) =>
        setShipping({
          carrier: suivi.armateur?.id ?? null,
          carrierName: suivi.armateur?.nom ?? null,
          containerNumber: suivi.conteneur,
          eta: suivi.eta,
          etaSource: suivi.eta_source,
          arrivedAt: suivi.arrivee_reelle,
          trackingUrl: suivi.tracking_url,
        }),
      )
      // Un colis qui n'existe pas encore côté API commune n'a simplement
      // pas de conteneur : ce n'est pas une erreur à afficher.
      .catch(() => setShipping(null));
  }, [parcel]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!agent) return <Redirect href="/(auth)/agent" />;

  if (!parcel) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('parcelDetail')} back />
        <EmptyState
          icon="alert-circle-outline"
          title={t('scanNotFound')}
          action={t('back')}
          onAction={() => router.replace('/agent')}
        />
      </View>
    );
  }

  const origin = agencyById(parcel.originAgencyId);
  const destination = agencyById(parcel.destinationAgencyId);
  const cycle = lifecycleFor(parcel.preparationSkipped);
  const next = nextStatus(parcel.status);
  const pendingSteps = cycle.filter((s) => !parcel.events.some((e) => e.status === s));

  const applyStatus = (status: ParcelStatus) => {
    if (!can(`status.${status}` as AgentPermission)) {
      Alert.alert(t('noPermission'));
      return;
    }
    Alert.alert(t('confirmStep', { step: t(STATUS_LABEL_KEY[status]) }), t(STATUS_HINT_KEY[status]), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('confirm'),
        onPress: () => {
          const ok = updateStatus(parcel.id, { status, viaScan: scanned === '1' });
          setToast(ok ? t('statusUpdated') : t('statusAlready'));
        },
      },
    ]);
  };

  const document = async (kind: 'invoice' | 'label', mode: 'share' | 'print') => {
    setBusy(true);
    try {
      if (mode === 'print') await printDocument(kind, parcel, origin, destination);
      else await shareDocument(kind, parcel, origin, destination);
    } catch {
      Alert.alert(t('documentError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={parcel.reference} subtitle={parcel.recipient.name} back compact>
        <View style={styles.headerRow}>
          <StatusBadge status={parcel.status} />
          <View style={{ width: Spacing.sm }} />
          <ModeBadge mode={parcel.mode} />
          <Text style={styles.headerAmount}>
            {isUnpriced(parcel) ? t('pending') : formatCurrency(parcel.pricing.total, lang)}
          </Text>
        </View>
      </NavyHeader>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.huge }]}
        showsVerticalScrollIndicator={false}>
        {scanned === '1' ? (
          <View style={[styles.scanned, { backgroundColor: c.primarySoft }]}>
            <Ionicons name="qr-code" size={15} color={c.primary} />
            <Text style={[styles.scannedText, { color: c.primary }]}>
              {t('viaScan')} — {parcel.reference}
            </Text>
          </View>
        ) : null}

        {/* Étape suivante */}
        <SectionTitle title={t('updateStatus')} icon="git-commit-outline" />
        {next && pendingSteps.includes(next) ? (
          <Button
            label={`${t('nextStep')} · ${t(STATUS_LABEL_KEY[next])}`}
            icon="arrow-forward-circle-outline"
            variant="accent"
            size="lg"
            disabled={!can(`status.${next}` as AgentPermission)}
            onPress={() => applyStatus(next)}
          />
        ) : null}

        <View style={styles.stepGrid}>
          {cycle.map((status) => {
            const done = parcel.events.some((e) => e.status === status);
            const allowed = can(`status.${status}` as AgentPermission);
            return (
              <Pressable
                key={status}
                disabled={done || !allowed}
                onPress={() => applyStatus(status)}
                style={({ pressed }) => [
                  styles.step,
                  {
                    backgroundColor: done ? c.surfaceAlt : c.surface,
                    borderColor: done ? c.border : allowed ? c.primary : c.border,
                    opacity: !allowed && !done ? 0.4 : pressed ? 0.8 : 1,
                  },
                ]}>
                <Ionicons
                  name={done ? 'checkmark-circle' : allowed ? 'ellipse-outline' : 'lock-closed-outline'}
                  size={15}
                  color={done ? Palette.green : allowed ? c.primary : c.textMuted}
                />
                <Text style={[styles.stepLabel, { color: done ? c.textMuted : c.text }]} numberOfLines={1}>
                  {t(STATUS_LABEL_KEY[status])}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {pendingSteps.length === 0 ? (
          <Text style={[styles.note, { color: c.textMuted }]}>{t('statusCollectedHint')}</Text>
        ) : null}

        {/* Paiement */}
        <View style={{ height: Spacing.xl }} />
        {/*
          Armateur et conteneur : le geste qui suit la réception, quand
          l'agent sait sur quel navire le colis part.
        */}
        <SectionTitle title={t('transportTitle')} icon="boat-outline" />
        <Card style={{ marginBottom: Spacing.xl }}>
          <Field
            label={t('shipCarrier')}
            value={shipping?.carrierName ?? '—'}
            icon="boat-outline"
          />
          <Field
            label={t('shipContainer')}
            value={shipping?.containerNumber ?? '—'}
            icon="cube-outline"
            mono
          />
          {/*
            Les deux dates, telles qu'elles ont été saisies. Les afficher ici
            évite d'ouvrir le formulaire pour savoir ce qu'il contient — et
            de le réécrire par inadvertance.
          */}
          <View style={styles.datesRow}>
            <Field
              label={t('shipEta')}
              value={shipping?.eta ? formatDate(shipping.eta, lang) : '—'}
              icon="calendar-outline"
            />
            <Field
              label={t('shipRealArrival')}
              value={shipping?.arrivedAt ? formatDate(shipping.arrivedAt, lang) : t('shipPending')}
              icon="checkmark-circle-outline"
            />
          </View>
          <Button
            label={t('transportAction')}
            icon="create-outline"
            variant="outline"
            onPress={() => setTransportOpen(true)}
          />
        </Card>

        <SectionTitle title={t('payment')} icon="card-outline" />
        {/*
          Un colis annoncé n'est pas encore tarifé : ses mesures se
          prennent à la réception. Afficher « NON PAYÉ · 0 $ » ferait croire
          à un impayé alors que rien n'est encore dû.
        */}
        {isUnpriced(parcel) ? (
          <Card>
            <View style={styles.notPriced}>
              <Ionicons name="hourglass-outline" size={16} color={c.textMuted} />
              <Text style={[styles.notPricedText, { color: c.textMuted }]}>
                {t('notPricedYet')}
              </Text>
            </View>
          </Card>
        ) : (
          <PaymentSummary payment={parcel.payment} />
        )}
        <Button
          label={t('recordPayment')}
          icon="cash-outline"
          variant="primary"
          disabled={!can('payment.record') || parcel.payment.balance <= 0}
          onPress={() => setPayOpen(true)}
          style={{ marginTop: Spacing.md }}
        />

        {/* Tarification */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('pricingTitle')} icon="calculator-outline" />
        <PricingCard pricing={parcel.pricing} />
        <Button
          label={t('adjustPrice')}
          icon="options-outline"
          variant="outline"
          disabled={!can('pricing.edit')}
          onPress={() => setPriceOpen(true)}
          style={{ marginTop: Spacing.md }}
        />

        {/* Informations */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('generalInfo')} icon="information-circle-outline" />
        <Card>
          <View style={styles.grid}>
            <Field label={t('recipient')} value={parcel.recipient.name} icon="person-outline" />
            <Field label={t('phone')} value={parcel.recipient.phone || '—'} icon="call-outline" mono />
          </View>
          <View style={styles.grid}>
            <Field
              label={t('recipientAccount')}
              value={parcel.recipient.kind === 'account' ? parcel.recipient.accountId ?? '—' : t('recipientGuest')}
              icon="id-card-outline"
            />
            <Field label={t('quantity')} value={String(parcel.quantity)} icon="cube-outline" />
          </View>
          <View style={styles.grid}>
            <Field label={t('origin')} value={origin?.city ?? '—'} icon="business-outline" />
            <Field label={t('destination')} value={destination?.city ?? '—'} icon="location-outline" />
          </View>
          <View style={[styles.grid, { marginBottom: -Spacing.lg }]}>
            <Field label={t('createdOn')} value={formatDate(parcel.createdAt, lang)} icon="calendar-outline" />
            <Field label={t('createdBy')} value={parcel.createdBy ?? '—'} icon="person-circle-outline" />
          </View>
        </Card>

        {/* Photos */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('photos')} icon="camera-outline" />
        <PhotoPicker
          photos={parcel.photos}
          onChange={(next) => {
            const added = next.filter((u) => !parcel.photos.includes(u));
            if (added.length) addParcelPhotos(parcel.id, added);
          }}
        />

        {/* Documents */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('documents')} icon="document-outline" />
        <Card style={{ alignItems: 'center' }}>
          <QRBlock value={qrPayload(parcel.reference)} reference={parcel.reference} caption={t('qrCaption')} size={150} />
          <View style={styles.docRow}>
            <Button
              label={t('labelPdf')}
              icon="print-outline"
              variant="primary"
              full={false}
              size="sm"
              loading={busy}
              onPress={() => document('label', 'print')}
              style={{ flex: 1, marginRight: Spacing.sm }}
            />
            <Button
              label={t('invoicePdf')}
              icon="share-outline"
              variant="outline"
              full={false}
              size="sm"
              loading={busy}
              onPress={() => document('invoice', 'share')}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* Historique */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('history')} icon="time-outline" />
        <Card>
          {/*
            La même frise que le client voit, avec les DEUX dates sous
            l'étape « Arrivée » : l'agent doit lire à l'écran exactement ce
            que lit le destinataire qui l'appelle au téléphone.
          */}
          <ParcelTimeline parcel={parcel} shipping={shipping} />
        </Card>
      </ScrollView>

      {toast ? (
        <View style={[styles.toast, { bottom: insets.bottom + Spacing.xl, backgroundColor: c.primaryDark }]}>
          <Ionicons name="checkmark-circle" size={17} color={Palette.white} />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <PaymentModal
        visible={payOpen}
        balance={parcel.payment.balance}
        onClose={() => setPayOpen(false)}
        onSubmit={(amount, method) => {
          const ok = recordPayment(parcel.id, amount, method);
          setPayOpen(false);
          setToast(ok ? t('paymentSaved') : t('noPermission'));
        }}
      />

      <PriceModal
        visible={priceOpen}
        currentTotal={parcel.pricing.total}
        onClose={() => setPriceOpen(false)}
        onDiscount={(percent, reason) => {
          const ok = setParcelDiscount(parcel.id, percent, reason);
          setPriceOpen(false);
          setToast(ok ? t('priceUpdated') : t('noPermission'));
        }}
        onManual={(total, reason) => {
          const ok = setParcelManualTotal(parcel.id, total, reason);
          setPriceOpen(false);
          setToast(ok ? t('priceUpdated') : t('noPermission'));
        }}
      />

      <TransportSheet
        visible={transportOpen}
        onClose={() => setTransportOpen(false)}
        parcelId={parcel.id}
        shipping={shipping}
        onSaved={(next) => {
          setShipping(next);
          setToast(t('transportSaved'));
        }}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Modale de paiement                                                 */
/* ------------------------------------------------------------------ */

const METHODS: [PaymentMethod, 'methodCash' | 'methodMobile' | 'methodTransfer' | 'methodCard'][] = [
  ['cash', 'methodCash'],
  ['mobile_money', 'methodMobile'],
  ['transfer', 'methodTransfer'],
  ['card', 'methodCard'],
];

function PaymentModal({
  visible,
  balance,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  balance: number;
  onClose: () => void;
  onSubmit: (amount: number, method: PaymentMethod) => void;
}) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');

  useEffect(() => {
    if (visible) setAmount(String(balance));
  }, [visible, balance]);

  const value = Number(amount.replace(',', '.'));
  const valid = Number.isFinite(value) && value > 0;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('recordPayment')}>
      <Text style={[styles.sheetLabel, { color: c.textMuted }]}>
        {t('amountBalance')} : {formatCurrency(balance, lang)}
      </Text>
      <TextInput
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        style={[styles.sheetInput, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
        placeholder={t('paymentAmount')}
        placeholderTextColor={c.textMuted}
      />

      <Text style={[styles.sheetLabel, { color: c.textMuted, marginTop: Spacing.lg }]}>
        {t('paymentMethod')}
      </Text>
      <View style={styles.chips}>
        {METHODS.map(([key, labelKey]) => {
          const active = method === key;
          return (
            <Pressable
              key={key}
              onPress={() => setMethod(key)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: active ? c.primary : c.surfaceAlt,
                  borderColor: active ? c.primary : c.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.chipText, { color: active ? Palette.white : c.text }]}>{t(labelKey)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Button
        label={t('save')}
        variant="accent"
        disabled={!valid}
        onPress={() => onSubmit(value, method)}
        style={{ marginTop: Spacing.xl }}
      />
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/*  Modale d'ajustement de prix                                        */
/* ------------------------------------------------------------------ */

function PriceModal({
  visible,
  currentTotal,
  onClose,
  onDiscount,
  onManual,
}: {
  visible: boolean;
  currentTotal: number;
  onClose: () => void;
  onDiscount: (percent: number, reason: string) => void;
  onManual: (total: number, reason: string) => void;
}) {
  const c = useTheme();
  const { t } = useI18n();
  const [percent, setPercent] = useState('');
  const [manual, setManual] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (visible) {
      setPercent('');
      setManual(String(currentTotal));
      setReason('');
    }
  }, [visible, currentTotal]);

  const p = Number(percent.replace(',', '.'));
  const m = Number(manual.replace(',', '.'));
  const reasonOk = reason.trim().length >= 3;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('adjustPrice')}>
      <Text style={[styles.sheetLabel, { color: c.textMuted }]}>{t('adjustReason')}</Text>
      <TextInput
        value={reason}
        onChangeText={setReason}
        style={[styles.sheetInput, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
        placeholder={t('adjustReason')}
        placeholderTextColor={c.textMuted}
      />
      {!reasonOk ? <Text style={[styles.sheetError, { color: c.accent }]}>{t('reasonRequired')}</Text> : null}

      <Text style={[styles.sheetLabel, { color: c.textMuted, marginTop: Spacing.lg }]}>
        {t('discountPercent')}
      </Text>
      <TextInput
        value={percent}
        onChangeText={setPercent}
        keyboardType="decimal-pad"
        style={[styles.sheetInput, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
        placeholder="0"
        placeholderTextColor={c.textMuted}
      />
      <Button
        label={t('applyDiscountAction')}
        variant="primary"
        size="sm"
        disabled={!reasonOk || !Number.isFinite(p) || p < 0 || p > 100}
        onPress={() => onDiscount(p, reason.trim())}
        style={{ marginTop: Spacing.sm }}
      />

      <Text style={[styles.sheetLabel, { color: c.textMuted, marginTop: Spacing.xl }]}>
        {t('manualPrice')}
      </Text>
      <TextInput
        value={manual}
        onChangeText={setManual}
        keyboardType="decimal-pad"
        style={[styles.sheetInput, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
        placeholder="0"
        placeholderTextColor={c.textMuted}
      />
      <Button
        label={t('applyManualAction')}
        variant="accent"
        size="sm"
        disabled={!reasonOk || !Number.isFinite(m) || m < 0}
        onPress={() => onManual(m, reason.trim())}
        style={{ marginTop: Spacing.sm }}
      />
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl },

  headerRow: { flexDirection: 'row', alignItems: 'center' },
  headerAmount: { marginLeft: 'auto', color: Palette.white, fontSize: FontSize.md, fontWeight: '800' },

  scanned: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginBottom: Spacing.lg,
  },
  scannedText: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 6 },

  stepGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Spacing.md, marginHorizontal: -Spacing.xs },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    margin: Spacing.xs,
  },
  stepLabel: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 5 },
  note: { fontSize: FontSize.xs, marginTop: Spacing.md, fontStyle: 'italic' },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  docRow: { flexDirection: 'row', marginTop: Spacing.lg, alignSelf: 'stretch' },

  datesRow: { flexDirection: 'row', flexWrap: 'wrap' },
  notPriced: { flexDirection: 'row', alignItems: 'center' },
  notPricedText: { fontSize: FontSize.sm, marginLeft: Spacing.sm, flex: 1, lineHeight: 19 },
  toast: {
    position: 'absolute',
    left: Spacing.xl,
    right: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  toastText: { color: Palette.white, fontSize: FontSize.sm, marginLeft: Spacing.sm, flex: 1 },

  backdrop: { flex: 1, backgroundColor: 'rgba(10,18,48,0.55)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.xl,
    paddingBottom: Spacing.huge,
    maxHeight: '86%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.lg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: FontSize.md, fontWeight: '800' },
  sheetClose: { fontSize: FontSize.sm, fontWeight: '700' },
  sheetLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sheetInput: {
    height: 50,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.lg,
    fontSize: FontSize.base,
    fontWeight: '600',
  },
  sheetError: { fontSize: FontSize.xs, marginTop: 4 },

  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginRight: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  chipText: { fontSize: FontSize.xs, fontWeight: '700' },
});
