import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { PhotoPicker } from '@/components/cargo/photo-picker';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { AGENCIES } from '@/data/agencies';
import { FontSize, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import { computePricing } from '@/lib/pricing';
import { MODE_ICON, MODE_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import type { TransportMode } from '@/types/parcel';

const MODES: TransportMode[] = ['sea', 'air', 'groupage'];

export default function NewParcelScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { agent, can, createParcel, lookupRecipient, tariffs } = useApp();

  /* — Produit — */
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [declaredCost, setDeclaredCost] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  /* — Destinataire — */
  const [identifier, setIdentifier] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestCity, setGuestCity] = useState('');
  const [guestCountry, setGuestCountry] = useState('');

  /* — Transport — */
  const [mode, setMode] = useState<TransportMode>('sea');
  const [measure, setMeasure] = useState('');
  // L'agence de l'agent est présélectionnée du côté où elle opère réellement
  const agentAgency = AGENCIES.find((a) => a.id === agent?.agencyId);
  const [originId, setOriginId] = useState(
    agentAgency && agentAgency.role !== 'destination' ? agentAgency.id : 'foshan',
  );
  const [destinationId, setDestinationId] = useState(
    agentAgency && agentAgency.role !== 'origin' ? agentAgency.id : 'abidjan',
  );
  const [skipPreparation, setSkipPreparation] = useState(false);

  const matched = useMemo(
    () => (identifier.trim() ? lookupRecipient(identifier) : undefined),
    [identifier, lookupRecipient],
  );

  const measureValue = Number(measure.replace(',', '.'));
  const quantityValue = Number(quantity.replace(',', '.'));
  const costValue = Number(declaredCost.replace(',', '.'));

  const preview = useMemo(
    () =>
      computePricing({
        mode,
        cbm: mode === 'air' ? undefined : measureValue || 0,
        weightKg: mode === 'air' ? measureValue || 0 : undefined,
        tariffs,
      }),
    [mode, measureValue, tariffs],
  );

  const valid =
    description.trim().length >= 3 &&
    Number.isFinite(quantityValue) &&
    quantityValue > 0 &&
    Number.isFinite(costValue) &&
    costValue >= 0 &&
    Number.isFinite(measureValue) &&
    measureValue > 0 &&
    identifier.trim().length > 0 &&
    (matched || guestName.trim().length > 1);

  const submit = () => {
    if (!valid) {
      Alert.alert(t('fillRequired'));
      return;
    }
    const parcel = createParcel({
      productName: productName.trim() || undefined,
      description: description.trim(),
      quantity: quantityValue,
      declaredCost: costValue,
      photos,
      recipientIdentifier: identifier.trim(),
      recipientName: guestName,
      recipientPhone: guestPhone,
      recipientEmail: guestEmail,
      recipientCity: guestCity,
      recipientCountry: guestCountry,
      originAgencyId: originId,
      destinationAgencyId: destinationId,
      mode,
      cbm: mode === 'air' ? undefined : measureValue,
      weightKg: mode === 'air' ? measureValue : undefined,
      preparationSkipped: skipPreparation,
    });

    Alert.alert(
      t('parcelSaved'),
      parcel.recipient.kind === 'account'
        ? t('parcelSavedAccount', { account: parcel.recipient.accountId ?? '' })
        : t('parcelSavedGuest', { ref: parcel.reference }),
      [
        {
          text: t('confirm'),
          onPress: () => router.replace({ pathname: '/agent/parcel/[id]', params: { id: parcel.id } }),
        },
      ],
    );
  };

  if (!agent) return <Redirect href="/(auth)/agent" />;
  if (!can('parcel.create')) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('newParcel')} back />
        <Card style={{ margin: Spacing.xl }}>
          <Text style={{ color: c.text }}>{t('noPermission')}</Text>
        </Card>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('newParcel')} subtitle={agent.name} back />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Photos */}
          <SectionTitle title={t('photos')} icon="camera-outline" />
          <Card style={{ marginBottom: Spacing.xl }}>
            <PhotoPicker photos={photos} onChange={setPhotos} />
          </Card>

          {/* Produit */}
          <SectionTitle title={t('parcel')} icon="cube-outline" />
          <TextField
            label={`${t('productName')} (${t('optional')})`}
            icon="bag-handle-outline"
            value={productName}
            onChangeText={setProductName}
            placeholder="—"
          />
          <Text style={[styles.label, { color: c.textMuted }]}>
            {t('productDescription')} · {t('required')}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            placeholder="…"
            placeholderTextColor={c.textMuted}
            style={[styles.textarea, { color: c.text, backgroundColor: c.surface, borderColor: c.border }]}
          />
          <View style={styles.row}>
            <TextField
              label={t('quantity')}
              icon="layers-outline"
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="number-pad"
              containerStyle={{ flex: 1, marginRight: Spacing.md }}
            />
            <TextField
              label={`${t('declaredCost')} ($)`}
              icon="cash-outline"
              value={declaredCost}
              onChangeText={setDeclaredCost}
              keyboardType="decimal-pad"
              placeholder="0"
              containerStyle={{ flex: 1 }}
            />
          </View>

          {/* Destinataire */}
          <SectionTitle title={t('recipient')} icon="person-outline" />
          <TextField
            label={t('recipientIdentifier')}
            icon="id-card-outline"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            placeholder={t('recipientIdentifierHint')}
          />

          {identifier.trim() ? (
            matched ? (
              <View style={[styles.match, { backgroundColor: '#DCFCE7', borderColor: '#15803D' }]}>
                <Ionicons name="checkmark-circle" size={16} color="#15803D" />
                <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                  <Text style={[styles.matchTitle, { color: '#15803D' }]}>{t('recipientFound')}</Text>
                  <Text style={[styles.matchSub, { color: '#166534' }]}>
                    {matched.name} · {matched.accountId} · {matched.city}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <View style={[styles.match, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                  <Ionicons name="information-circle" size={16} color={c.accent} />
                  <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                    <Text style={[styles.matchTitle, { color: c.accent }]}>{t('recipientNotFound')}</Text>
                    <Text style={[styles.matchSub, { color: c.textMuted }]}>
                      {t('recipientNotFoundHint')}
                    </Text>
                  </View>
                </View>
                <TextField
                  label={`${t('fullName')} · ${t('required')}`}
                  icon="person-outline"
                  value={guestName}
                  onChangeText={setGuestName}
                />
                <View style={styles.row}>
                  <TextField
                    label={t('phone')}
                    icon="call-outline"
                    value={guestPhone}
                    onChangeText={setGuestPhone}
                    keyboardType="phone-pad"
                    containerStyle={{ flex: 1, marginRight: Spacing.md }}
                  />
                  <TextField
                    label={`${t('email')} (${t('optional')})`}
                    icon="mail-outline"
                    value={guestEmail}
                    onChangeText={setGuestEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    containerStyle={{ flex: 1 }}
                  />
                </View>
                <View style={styles.row}>
                  <TextField
                    label={t('agencyCity')}
                    icon="location-outline"
                    value={guestCity}
                    onChangeText={setGuestCity}
                    containerStyle={{ flex: 1, marginRight: Spacing.md }}
                  />
                  <TextField
                    label={t('agencyCountry')}
                    icon="flag-outline"
                    value={guestCountry}
                    onChangeText={setGuestCountry}
                    containerStyle={{ flex: 1 }}
                  />
                </View>
              </>
            )
          ) : null}

          {/* Transport */}
          <SectionTitle title={t('chooseMode')} icon="swap-horizontal-outline" />
          <View style={styles.modes}>
            {MODES.map((m) => {
              const active = mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={({ pressed }) => [
                    styles.modeChip,
                    {
                      backgroundColor: active ? c.primary : c.surface,
                      borderColor: active ? c.primary : c.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}>
                  <Ionicons name={MODE_ICON[m]} size={15} color={active ? Palette.white : c.primary} />
                  <Text style={[styles.modeLabel, { color: active ? Palette.white : c.text }]}>
                    {t(MODE_LABEL_KEY[m])}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label={mode === 'air' ? t('weightKgLabel') : t('volumeCbm')}
            icon={mode === 'air' ? 'barbell-outline' : 'albums-outline'}
            value={measure}
            onChangeText={setMeasure}
            keyboardType="decimal-pad"
            placeholder="0"
            containerStyle={{ marginTop: Spacing.lg }}
          />

          <AgencyPicker label={t('chooseOrigin')} value={originId} onChange={setOriginId} kind="origin" />
          <AgencyPicker
            label={t('chooseDestination')}
            value={destinationId}
            onChange={setDestinationId}
            kind="destination"
          />

          {/* Préparation */}
          <Card style={{ marginTop: Spacing.lg }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, marginRight: Spacing.md }}>
                <Text style={[styles.switchLabel, { color: c.text }]}>{t('preparationSkip')}</Text>
                <Text style={[styles.switchHint, { color: c.textMuted }]}>{t('preparationSkipHint')}</Text>
              </View>
              <Switch
                value={skipPreparation}
                onValueChange={setSkipPreparation}
                trackColor={{ true: c.accent, false: c.borderStrong }}
                thumbColor={Palette.white}
              />
            </View>
          </Card>

          {/* Prix estimé */}
          <View style={[styles.preview, { backgroundColor: c.primary }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.previewLabel}>{t('estimatedPrice')}</Text>
              <Text style={styles.previewRule}>
                {measureValue || 0} {mode === 'air' ? 'kg' : 'CBM'} × {formatCurrency(preview.unitRate, lang)}
                {preview.handlingFee > 0 ? ` + ${formatCurrency(preview.handlingFee, lang)}` : ''}
              </Text>
            </View>
            <Text style={styles.previewValue}>{formatCurrency(preview.total, lang)}</Text>
          </View>

          <Button
            label={t('saveParcel')}
            icon="save-outline"
            variant="accent"
            size="lg"
            disabled={!valid}
            onPress={submit}
            style={{ marginTop: Spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function AgencyPicker({
  label,
  value,
  onChange,
  kind,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  kind: 'origin' | 'destination';
}) {
  const c = useTheme();
  const list = AGENCIES.filter((a) => (kind === 'origin' ? a.role !== 'destination' : a.role !== 'origin'));
  return (
    <View style={{ marginTop: Spacing.md }}>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {list.map((a) => {
          const active = value === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onChange(a.id)}
              style={({ pressed }) => [
                styles.agencyChip,
                {
                  backgroundColor: active ? c.primarySoft : c.surface,
                  borderColor: active ? c.primary : c.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <Text style={[styles.agencyCity, { color: active ? c.primary : c.text }]}>{a.city}</Text>
              <Text style={[styles.agencyCountry, { color: c.textMuted }]}>{a.country}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  row: { flexDirection: 'row' },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  textarea: {
    minHeight: 88,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    fontSize: FontSize.base,
    lineHeight: 21,
    marginBottom: Spacing.lg,
  },

  match: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    marginBottom: Spacing.lg,
  },
  matchTitle: { fontSize: FontSize.sm, fontWeight: '800' },
  matchSub: { fontSize: FontSize.xs, marginTop: 2, lineHeight: 16 },

  modes: { flexDirection: 'row' },
  modeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    marginRight: Spacing.sm,
  },
  modeLabel: { fontSize: FontSize.xs, fontWeight: '800', marginLeft: 5 },

  agencyChip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    marginRight: Spacing.sm,
    minWidth: 96,
  },
  agencyCity: { fontSize: FontSize.sm, fontWeight: '800' },
  agencyCountry: { fontSize: 10, marginTop: 1 },

  switchRow: { flexDirection: 'row', alignItems: 'center' },
  switchLabel: { fontSize: FontSize.sm, fontWeight: '700' },
  switchHint: { fontSize: FontSize.xs, marginTop: 2, lineHeight: 16 },

  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    marginTop: Spacing.xl,
  },
  previewLabel: {
    color: Palette.navy300,
    fontSize: FontSize.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
  },
  previewRule: { color: Palette.white, fontSize: FontSize.xs, marginTop: 3 },
  previewValue: { color: Palette.white, fontSize: FontSize.xl, fontWeight: '800' },
});
