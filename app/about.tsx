import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/cargo/brand';
import { NavyHeader } from '@/components/cargo/header';
import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import {
  COMMITMENTS,
  COMPANY,
  CORRIDORS,
  INTRO,
  KEY_FIGURES,
  MISSION,
  PROCESS,
  SERVICES,
  VISION,
} from '@/data/company';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { MODE_ICON, MODE_LABEL_KEY } from '@/lib/status';

export default function AboutScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, L } = useI18n();

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('about')} subtitle={t('brandTagline')} back>
        <View style={styles.figures}>
          {KEY_FIGURES.map((f) => (
            <View key={f.value + L(f.label)} style={styles.figure}>
              <Text style={styles.figureValue}>{f.value}</Text>
              <Text style={styles.figureLabel} numberOfLines={2}>
                {L(f.label)}
              </Text>
            </View>
          ))}
        </View>
      </NavyHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Qui sommes-nous */}
        <SectionTitle title={t('aboutWho')} icon="business-outline" />
        <Card style={{ marginBottom: Spacing.xxl }}>
          <BrandMark size="sm" />
          <Text style={[styles.paragraph, { color: c.text, marginTop: Spacing.lg }]}>{L(INTRO)}</Text>
        </Card>

        {/* Mission & vision */}
        <SectionTitle title={t('aboutMission')} icon="flag-outline" />
        <Card style={{ marginBottom: Spacing.xl }}>
          <Text style={[styles.paragraph, { color: c.text }]}>{L(MISSION)}</Text>
        </Card>

        <SectionTitle title={t('aboutVision')} icon="telescope-outline" />
        <Card style={{ marginBottom: Spacing.xxl }}>
          <Text style={[styles.paragraph, { color: c.text }]}>{L(VISION)}</Text>
        </Card>

        {/* Services */}
        <SectionTitle title={t('aboutServices')} icon="layers-outline" />
        {SERVICES.map((s) => (
          <Card key={L(s.title)} style={{ marginBottom: Spacing.md }}>
            <View style={styles.serviceHead}>
              <View style={[styles.serviceIcon, { backgroundColor: c.primarySoft }]}>
                <Ionicons
                  name={s.icon as React.ComponentProps<typeof Ionicons>['name']}
                  size={18}
                  color={c.primary}
                />
              </View>
              <Text style={[styles.serviceTitle, { color: c.text }]}>{L(s.title)}</Text>
            </View>
            <Text style={[styles.paragraph, { color: c.textMuted, marginTop: Spacing.sm }]}>{L(s.body)}</Text>
          </Card>
        ))}

        {/* Fonctionnement */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('aboutProcess')} icon="git-branch-outline" />
        {PROCESS.map((p, i) => (
          <View key={p.step} style={styles.processRow}>
            <View style={styles.processRail}>
              <View style={[styles.processBubble, { backgroundColor: c.primary }]}>
                <Text style={styles.processNumber}>{p.step}</Text>
              </View>
              {i < PROCESS.length - 1 ? (
                <View style={[styles.processLine, { backgroundColor: c.border }]} />
              ) : null}
            </View>
            <View style={styles.processBody}>
              <Text style={[styles.processStep, { color: c.textMuted }]}>
                {t('stepLabel', { n: p.step })}
              </Text>
              <Text style={[styles.processTitle, { color: c.text }]}>{L(p.title)}</Text>
              <Text style={[styles.paragraph, { color: c.textMuted, marginTop: 4 }]}>{L(p.body)}</Text>
            </View>
          </View>
        ))}

        {/* Destinations */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('aboutCorridors')} icon="navigate-outline" />
        <Card style={{ marginBottom: Spacing.xxl }}>
          {CORRIDORS.map((corridor, i) => (
            <View
              key={corridor.from}
              style={[
                styles.corridor,
                {
                  borderBottomColor: c.border,
                  borderBottomWidth: i === CORRIDORS.length - 1 ? 0 : StyleSheet.hairlineWidth,
                },
              ]}>
              <View style={styles.corridorHead}>
                <Text style={[styles.corridorFrom, { color: c.text }]}>{corridor.from}</Text>
                <Ionicons name="arrow-forward" size={14} color={c.accent} style={{ marginHorizontal: 8 }} />
                <Text style={[styles.corridorTo, { color: c.text }]}>{corridor.to.join(' · ')}</Text>
              </View>
              <View style={styles.corridorModes}>
                {corridor.modes.map((m) => (
                  <View key={m} style={[styles.miniMode, { backgroundColor: c.surfaceAlt }]}>
                    <Ionicons name={MODE_ICON[m]} size={10} color={c.primary} />
                    <Text style={[styles.miniModeLabel, { color: c.textMuted }]}>{t(MODE_LABEL_KEY[m])}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
          <Button
            label={t('agencies')}
            icon="business-outline"
            variant="outline"
            size="sm"
            onPress={() => router.push('/agencies')}
            style={{ marginTop: Spacing.lg }}
          />
        </Card>

        {/* Engagements */}
        <SectionTitle title={t('aboutCommitments')} icon="ribbon-outline" />
        {COMMITMENTS.map((k) => (
          <Card key={L(k.title)} style={{ marginBottom: Spacing.md }}>
            <View style={styles.serviceHead}>
              <View style={[styles.serviceIcon, { backgroundColor: c.accentSoft }]}>
                <Ionicons
                  name={k.icon as React.ComponentProps<typeof Ionicons>['name']}
                  size={18}
                  color={c.accent}
                />
              </View>
              <Text style={[styles.serviceTitle, { color: c.text }]}>{L(k.title)}</Text>
            </View>
            <Text style={[styles.paragraph, { color: c.textMuted, marginTop: Spacing.sm }]}>{L(k.body)}</Text>
          </Card>
        ))}

        {/* Société */}
        <View style={{ height: Spacing.xl }} />
        <SectionTitle title={t('aboutCompany')} icon="document-text-outline" />
        <Card>
          <Row label={t('legalName')} value={COMPANY.legalName} />
          <Row label={t('foundedIn')} value={String(COMPANY.founded)} />
          <Row label={t('headquarters')} value={COMPANY.headquarters} />
          <Row label={t('website')} value={COMPANY.website} />
          <Row label={t('email')} value={COMPANY.email} />
          <Row label={t('phone')} value={COMPANY.phone} last />
          <Button
            label={t('supportTitle')}
            icon="mail-outline"
            variant="accent"
            onPress={() => router.push('/support')}
            style={{ marginTop: Spacing.lg }}
          />
          <Button
            label={COMPANY.phone}
            icon="call-outline"
            variant="ghost"
            onPress={() => Linking.openURL(`tel:${COMPANY.phone.replace(/\s/g, '')}`)}
            style={{ marginTop: Spacing.xs }}
          />
        </Card>

        <Text style={[styles.footer, { color: c.textMuted }]}>
          {t('brandName')} — {t('brandTagline')}
        </Text>
      </ScrollView>
    </View>
  );
}

function Row({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  const c = useTheme();
  return (
    <View
      style={[
        styles.row,
        { borderBottomColor: c.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
      ]}>
      <Text style={[styles.rowLabel, { color: c.textMuted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: c.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },

  figures: { flexDirection: 'row' },
  figure: { flex: 1, alignItems: 'center' },
  figureValue: { color: Palette.white, fontSize: FontSize.xl, fontWeight: '800' },
  figureLabel: { color: Palette.navy300, fontSize: 10, textAlign: 'center', marginTop: 2 },

  paragraph: { fontSize: FontSize.sm, lineHeight: 22 },

  serviceHead: { flexDirection: 'row', alignItems: 'center' },
  serviceIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  serviceTitle: { fontSize: FontSize.base, fontWeight: '800', flex: 1 },

  processRow: { flexDirection: 'row' },
  processRail: { width: 34, alignItems: 'center' },
  processBubble: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.sm,
  },
  processNumber: { color: Palette.white, fontWeight: '800', fontSize: FontSize.sm },
  processLine: { width: 2, flex: 1, minHeight: 20, marginVertical: 3 },
  processBody: { flex: 1, paddingLeft: Spacing.md, paddingBottom: Spacing.xl },
  processStep: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: '700' },
  processTitle: { fontSize: FontSize.base, fontWeight: '800', marginTop: 2 },

  corridor: { paddingVertical: Spacing.md },
  corridorHead: { flexDirection: 'row', alignItems: 'center' },
  corridorFrom: { fontSize: FontSize.sm, fontWeight: '800' },
  corridorTo: { fontSize: FontSize.sm, fontWeight: '600', flex: 1 },
  corridorModes: { flexDirection: 'row', marginTop: Spacing.sm },
  miniMode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    marginRight: Spacing.xs,
  },
  miniModeLabel: { fontSize: 9, fontWeight: '700', marginLeft: 3 },

  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.md },
  rowLabel: { fontSize: FontSize.sm, marginRight: Spacing.lg },
  rowValue: { fontSize: FontSize.sm, fontWeight: '700', flex: 1, textAlign: 'right' },

  footer: { fontSize: FontSize.xs, textAlign: 'center', marginTop: Spacing.xxl },
});
