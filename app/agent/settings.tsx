import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { TextField } from '@/components/cargo/text-field';
import { Button, Card, Field, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { useApp } from '@/store/app-store';

/**
 * Barème par défaut, modifiable sans toucher au code.
 * Chaque enregistrement incrémente la révision, tracée dans les tarifications.
 */
export default function AgentSettingsScreen() {
  const c = useTheme();
  const { t, lang } = useI18n();
  const { agent, tariffs, updateTariffs, can } = useApp();

  const [sea, setSea] = useState(String(tariffs.seaPerCbm));
  const [groupage, setGroupage] = useState(String(tariffs.groupagePerCbm));
  const [air, setAir] = useState(String(tariffs.airPerKg));
  const [handling, setHandling] = useState(String(tariffs.handlingFee));
  const [discount, setDiscount] = useState(String(tariffs.globalDiscountPercent));

  useEffect(() => {
    setSea(String(tariffs.seaPerCbm));
    setGroupage(String(tariffs.groupagePerCbm));
    setAir(String(tariffs.airPerKg));
    setHandling(String(tariffs.handlingFee));
    setDiscount(String(tariffs.globalDiscountPercent));
  }, [tariffs]);

  const num = (v: string) => Number(v.replace(',', '.'));
  const valid = [sea, groupage, air, handling, discount].every((v) => Number.isFinite(num(v)) && num(v) >= 0);
  const editable = can('tariffs.edit');

  const save = () => {
    if (!valid) return;
    const ok = updateTariffs({
      seaPerCbm: num(sea),
      groupagePerCbm: num(groupage),
      airPerKg: num(air),
      handlingFee: num(handling),
      globalDiscountPercent: Math.min(100, num(discount)),
    });
    Alert.alert(ok ? t('tariffSaved', { n: tariffs.revision + 1 }) : t('noPermission'));
  };

  if (!agent) return <Redirect href="/(auth)/agent" />;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('tariffsTitle')} subtitle={t('tariffsSub')} back />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {!editable ? (
            <View style={[styles.lock, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="lock-closed" size={15} color={c.accent} />
              <Text style={[styles.lockText, { color: c.accent }]}>{t('noPermission')}</Text>
            </View>
          ) : null}

          <SectionTitle title={t('tariffsTitle')} icon="pricetags-outline" />
          <TextField
            label={t('tariffSea')}
            icon="boat-outline"
            value={sea}
            onChangeText={setSea}
            keyboardType="decimal-pad"
            editable={editable}
          />
          <TextField
            label={t('tariffGroupage')}
            icon="albums-outline"
            value={groupage}
            onChangeText={setGroupage}
            keyboardType="decimal-pad"
            editable={editable}
          />
          <TextField
            label={t('tariffAir')}
            icon="airplane-outline"
            value={air}
            onChangeText={setAir}
            keyboardType="decimal-pad"
            editable={editable}
          />
          <TextField
            label={t('tariffHandling')}
            icon="document-text-outline"
            value={handling}
            onChangeText={setHandling}
            keyboardType="decimal-pad"
            editable={editable}
          />
          <TextField
            label={t('tariffGlobalDiscount')}
            icon="pricetag-outline"
            value={discount}
            onChangeText={setDiscount}
            keyboardType="decimal-pad"
            editable={editable}
          />

          <Button
            label={t('tariffSave')}
            icon="save-outline"
            variant="accent"
            disabled={!valid || !editable}
            onPress={save}
          />

          <View style={{ height: Spacing.xxl }} />
          <SectionTitle title={t('lastUpdate')} icon="time-outline" />
          <Card>
            <View style={styles.grid}>
              <Field
                label={t('tariffRevisionLabel', { n: tariffs.revision })}
                value={tariffs.updatedAt ? formatDateTime(tariffs.updatedAt, lang) : '—'}
                icon="git-commit-outline"
              />
              <Field label={t('recordedBy')} value={tariffs.updatedBy ?? '—'} icon="person-outline" />
            </View>
            <View style={[styles.grid, { marginBottom: -Spacing.lg }]}>
              <Field
                label={t('tariffSea')}
                value={`${formatCurrency(tariffs.seaPerCbm, lang)} ${t('perCbm')}`}
                icon="boat-outline"
              />
              <Field
                label={t('tariffAir')}
                value={`${formatCurrency(tariffs.airPerKg, lang)} ${t('perKg')}`}
                icon="airplane-outline"
              />
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  lock: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.sm,
    marginBottom: Spacing.lg,
  },
  lockText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
