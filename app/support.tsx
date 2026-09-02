import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { CONTACT_EMAIL, SUPPORT_EMAIL, SUPPORT_PHONE, agencyById } from '@/data/agencies';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency } from '@/lib/format';
import { STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';

/**
 * Assistance : composition d'un e-mail vers CARGO STAR, pré-rempli avec les
 * informations du colis concerné lorsque l'utilisateur en sélectionne un.
 */
export default function SupportScreen({ asTab = false }: { asTab?: boolean } = {}) {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { myParcels, getParcel, session } = useApp();
  const params = useLocalSearchParams<{ parcel?: string }>();

  const [selectedId, setSelectedId] = useState<string | null>(
    typeof params.parcel === 'string' ? params.parcel : null,
  );
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const parcel = selectedId ? getParcel(selectedId) : undefined;

  const body = useMemo(() => {
    const lines: string[] = [];
    if (parcel) {
      const origin = agencyById(parcel.originAgencyId);
      const destination = agencyById(parcel.destinationAgencyId);
      lines.push('--- Informations du colis ---');
      lines.push(`Référence : ${parcel.reference}`);
      lines.push(`Destinataire : ${parcel.recipient.name}`);
      lines.push(`Trajet : ${origin?.city ?? '—'} → ${destination?.city ?? parcel.recipient.city}`);
      lines.push(`Statut actuel : ${t(STATUS_LABEL_KEY[parcel.status])}`);
      lines.push(
        `Montant : ${formatCurrency(parcel.pricing.total, lang)} — ${t(
          parcel.payment.status === 'paid'
            ? 'paymentPaid'
            : parcel.payment.status === 'partial'
              ? 'paymentPartial'
              : 'paymentUnpaid',
        )}`,
      );
      lines.push('-----------------------------');
      lines.push('');
    }
    if (session.kind === 'client') {
      lines.push(`Compte : ${session.accountId} (${session.email})`);
      lines.push('');
    }
    lines.push(message);
    return lines.join('\n');
  }, [parcel, message, session, t, lang]);

  const finalSubject = subject.trim()
    ? subject.trim()
    : parcel
      ? `CARGO STAR — colis ${parcel.reference}`
      : 'CARGO STAR — demande d’information';

  const send = async () => {
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(finalSubject)}&body=${encodeURIComponent(body)}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(t('supportMailError'), SUPPORT_EMAIL);
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert(t('supportMailError'), SUPPORT_EMAIL);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('supportTitle')} subtitle={t('brandTagline')} back={!asTab} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Card style={{ marginBottom: Spacing.xl }}>
            <Text style={[styles.intro, { color: c.text }]}>{t('supportSub')}</Text>
          </Card>

          {/* Colis concerné */}
          <SectionTitle title={t('supportChooseParcel')} icon="cube-outline" />
          <View style={styles.chips}>
            <Chip label={t('supportGeneral')} active={!selectedId} onPress={() => setSelectedId(null)} />
            {myParcels.map((p) => (
              <Chip
                key={p.id}
                label={p.reference}
                active={selectedId === p.id}
                onPress={() => setSelectedId(p.id)}
              />
            ))}
          </View>
          {parcel ? (
            <View style={[styles.prefill, { backgroundColor: c.surfaceAlt }]}>
              <Ionicons name="information-circle-outline" size={14} color={c.primary} />
              <Text style={[styles.prefillText, { color: c.textMuted }]}>{t('supportPrefill')}</Text>
            </View>
          ) : null}

          {/* Message */}
          <View style={{ height: Spacing.xl }} />
          <SectionTitle title={t('supportMessage')} icon="create-outline" />
          <TextField
            label={t('supportSubject')}
            icon="text-outline"
            value={subject}
            onChangeText={setSubject}
            placeholder={finalSubject}
          />
          <Text style={[styles.label, { color: c.textMuted }]}>{t('supportMessage')}</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={7}
            textAlignVertical="top"
            placeholder="…"
            placeholderTextColor={c.textMuted}
            style={[
              styles.textarea,
              { color: c.text, backgroundColor: c.surface, borderColor: c.border },
            ]}
          />

          <Button
            label={t('supportSend')}
            icon="mail-outline"
            variant="accent"
            size="lg"
            onPress={send}
            style={{ marginTop: Spacing.lg }}
          />

          {/* Contacts directs */}
          <View style={{ height: Spacing.xxl }} />
          <SectionTitle title={t('supportDirect')} icon="call-outline" />
          <Card padded={false}>
            <ContactRow
              icon="mail-outline"
              label={SUPPORT_EMAIL}
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
            />
            <ContactRow
              icon="business-outline"
              label={CONTACT_EMAIL}
              onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)}
            />
            <ContactRow
              icon="call-outline"
              label={`${t('supportCall')} · ${SUPPORT_PHONE}`}
              onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`)}
              last
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? c.primary : c.surface,
          borderColor: active ? c.primary : c.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <Text style={[styles.chipText, { color: active ? '#FFFFFF' : c.text }]}>{label}</Text>
    </Pressable>
  );
}

function ContactRow({
  icon,
  label,
  onPress,
  last = false,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.contactRow,
        {
          borderBottomColor: c.border,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <View style={[styles.contactIcon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={16} color={c.primary} />
      </View>
      <Text style={[styles.contactLabel, { color: c.text }]} numberOfLines={1}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={15} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  intro: { fontSize: FontSize.sm, lineHeight: 21 },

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

  prefill: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, borderRadius: Radius.sm },
  prefillText: { fontSize: FontSize.xs, marginLeft: 6, flex: 1 },

  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  textarea: {
    minHeight: 140,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    fontSize: FontSize.base,
    lineHeight: 21,
  },

  contactRow: { flexDirection: 'row', alignItems: 'center', padding: Spacing.lg },
  contactIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  contactLabel: { flex: 1, fontSize: FontSize.sm, fontWeight: '600' },
});
