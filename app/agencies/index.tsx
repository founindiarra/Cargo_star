import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { SectionTitle } from '@/components/cargo/ui';
import { AGENCIES } from '@/data/agencies';
import { FontSize, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { MODE_ICON, MODE_LABEL_KEY } from '@/lib/status';
import type { Agency } from '@/types/agency';

export default function AgenciesScreen() {
  const c = useTheme();
  const { t } = useI18n();
  const origin = AGENCIES.filter((a) => a.role !== 'destination');
  const destination = AGENCIES.filter((a) => a.role === 'destination');

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('agencies')} subtitle={t('agenciesSub')} back />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionTitle title={t('originAgencies')} icon="airplane-outline" />
        {origin.map((a) => (
          <AgencyRow key={a.id} agency={a} />
        ))}

        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('destinationAgencies')} icon="location-outline" />
        {destination.map((a) => (
          <AgencyRow key={a.id} agency={a} />
        ))}
      </ScrollView>
    </View>
  );
}

function AgencyRow({ agency }: { agency: Agency }) {
  const c = useTheme();
  const router = useRouter();
  const { t, L } = useI18n();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/agencies/[id]', params: { id: agency.id } })}
      style={({ pressed }) => [
        styles.card,
        Shadow.sm,
        { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.9 : 1 },
      ]}>
      <View style={styles.cardTop}>
        <View style={[styles.flagBox, { backgroundColor: c.primarySoft }]}>
          <Ionicons name="business" size={18} color={c.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.city, { color: c.text }]}>{agency.city}</Text>
          <Text style={[styles.country, { color: c.textMuted }]}>
            {agency.country} · {L(agency.zone)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={c.textMuted} />
      </View>

      <Text style={[styles.address, { color: c.textMuted }]} numberOfLines={2}>
        {agency.address}
      </Text>

      <View style={[styles.modes, { borderTopColor: c.border }]}>
        {agency.modes.map((m) => (
          <View key={m} style={[styles.mode, { backgroundColor: c.surfaceAlt }]}>
            <Ionicons name={MODE_ICON[m]} size={11} color={c.primary} />
            <Text style={[styles.modeLabel, { color: c.textMuted }]}>{t(MODE_LABEL_KEY[m])}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  flagBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  city: { fontSize: FontSize.md, fontWeight: '800' },
  country: { fontSize: FontSize.xs, marginTop: 1 },
  address: { fontSize: FontSize.xs, marginTop: Spacing.md, lineHeight: 17 },
  modes: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    marginRight: Spacing.xs,
  },
  modeLabel: { fontSize: 10, fontWeight: '700', marginLeft: 3 },
});
