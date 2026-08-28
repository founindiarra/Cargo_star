import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { Button, Card, EmptyState, Field, SectionTitle } from '@/components/cargo/ui';
import { agencyById } from '@/data/agencies';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { MODE_ICON, MODE_LABEL_KEY } from '@/lib/status';

export default function AgencyDetailScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, L } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const agency = agencyById(String(id));

  if (!agency) {
    return (
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <NavyHeader title={t('agencyDetail')} back />
        <EmptyState
          icon="business-outline"
          title={t('noResults')}
          action={t('back')}
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/agencies'))}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={agency.city} subtitle={`${agency.country} · ${L(agency.zone)}`} back />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ marginBottom: Spacing.xl }}>
          <Text style={[styles.name, { color: c.text }]}>{agency.name}</Text>
          <Text style={[styles.description, { color: c.textMuted }]}>{L(agency.description)}</Text>
        </Card>

        <SectionTitle title={t('agencyDetail')} icon="information-circle-outline" />
        <Card style={{ marginBottom: Spacing.xl }}>
          <View style={styles.grid}>
            <Field label={t('agencyCountry')} value={agency.country} icon="flag-outline" />
            <Field label={t('agencyCity')} value={agency.city} icon="location-outline" />
          </View>
          <Field label={t('agencyAddress')} value={agency.address} icon="map-outline" />
          <Field label={t('agencyEmail')} value={agency.email} icon="mail-outline" />
          <Field label={t('phone')} value={agency.phone} icon="call-outline" mono />
          <Field
            label={t('agencyContact')}
            value={`${agency.contactName} — ${L(agency.contactRole)}`}
            icon="person-outline"
          />
          <View style={{ marginBottom: -Spacing.lg }}>
            <Field label={t('agencyHours')} value={L(agency.hours)} icon="time-outline" />
          </View>
        </Card>

        <SectionTitle title={t('agencyModes')} icon="swap-horizontal-outline" />
        <View style={styles.modes}>
          {agency.modes.map((m) => (
            <View key={m} style={[styles.mode, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name={MODE_ICON[m]} size={16} color={c.primary} />
              <Text style={[styles.modeLabel, { color: c.text }]}>{t(MODE_LABEL_KEY[m])}</Text>
            </View>
          ))}
        </View>

        <Button
          label={`${t('callAgency')} · ${agency.phone}`}
          icon="call-outline"
          variant="primary"
          onPress={() => Linking.openURL(`tel:${agency.phone.replace(/\s/g, '')}`)}
          style={{ marginTop: Spacing.xl }}
        />
        <Button
          label={`${t('emailAgency')} · ${agency.email}`}
          icon="mail-outline"
          variant="outline"
          onPress={() => Linking.openURL(`mailto:${agency.email}`)}
          style={{ marginTop: Spacing.md }}
        />
        <Button
          label={t('support')}
          icon="help-buoy-outline"
          variant="ghost"
          onPress={() => router.push('/support')}
          style={{ marginTop: Spacing.md }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  name: { fontSize: FontSize.md, fontWeight: '800', marginBottom: Spacing.sm },
  description: { fontSize: FontSize.sm, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  modes: { flexDirection: 'row', flexWrap: 'wrap' },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginRight: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  modeLabel: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: 6 },
});
