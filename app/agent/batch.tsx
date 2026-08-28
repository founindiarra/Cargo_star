import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavyHeader } from '@/components/cargo/header';
import { ParcelCard } from '@/components/cargo/parcel-card';
import { Sheet, sheetStyles } from '@/components/cargo/sheet';
import { Button, Card, EmptyState } from '@/components/cargo/ui';
import { FontSize, Palette, Radius, Shadow, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDate } from '@/lib/format';
import { STATUS_HINT_KEY, STATUS_LABEL_KEY } from '@/lib/status';
import { useApp } from '@/store/app-store';
import type { AgentPermission } from '@/types/agent';
import { LIFECYCLE, type ParcelStatus } from '@/types/parcel';

/**
 * Traitement par lot : sélection de plusieurs colis d'une même expédition,
 * puis application d'une seule étape (avec sa date) à tous en une validation,
 * précédée d'une confirmation récapitulative.
 */
export default function BatchScreen() {
  const c = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { agent, visibleParcels: parcels, shipments, applyBatch, can } = useApp();

  const [shipmentFilter, setShipmentFilter] = useState<string>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState<ParcelStatus>('departed');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const visible = useMemo(() => {
    if (shipmentFilter === 'all') return parcels;
    if (shipmentFilter === 'none') return parcels.filter((p) => !p.shipmentId);
    return parcels.filter((p) => p.shipmentId === shipmentFilter);
  }, [parcels, shipmentFilter]);

  /** Colis auxquels l'étape choisie peut réellement s'appliquer */
  const eligible = useMemo(
    () => visible.filter((p) => !p.events.some((e) => e.status === step)),
    [visible, step],
  );

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selectAll = () => setSelected(eligible.map((p) => p.id));
  const clear = () => setSelected([]);

  const allowed = can('batch.apply') && can(`status.${step}` as AgentPermission);

  const run = () => {
    const result = applyBatch(selected, { status: step, date: new Date(date).toISOString(), note: note.trim() || undefined });
    setConfirmOpen(false);
    setSelected([]);
    const lines = [t('batchDone', { count: result.applied.length })];
    if (result.skipped.length) lines.push(t('batchSkipped', { count: result.skipped.length }));
    Alert.alert(t('batchTitle'), lines.join('\n'), [
      { text: t('close') },
      { text: t('dashParcels'), onPress: () => router.push('/agent/parcels') },
    ]);
  };

  if (!agent) return <Redirect href="/(auth)/agent" />;

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('batchTitle')} subtitle={t('batchSub')} back />

      {/* Filtre par expédition */}
      <View style={[styles.filters, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <Filter label={t('allShipments')} active={shipmentFilter === 'all'} onPress={() => setShipmentFilter('all')} />
          {shipments.map((s) => (
            <Filter
              key={s.id}
              label={s.billOfLading}
              active={shipmentFilter === s.id}
              onPress={() => setShipmentFilter(s.id)}
            />
          ))}
          <Filter label={t('noShipment')} active={shipmentFilter === 'none'} onPress={() => setShipmentFilter('none')} />
        </ScrollView>
      </View>

      {/* Étape à appliquer */}
      <View style={[styles.stepBar, { backgroundColor: c.surfaceAlt, borderBottomColor: c.border }]}>
        <Text style={[styles.stepBarLabel, { color: c.textMuted }]}>{t('batchChooseStep')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {LIFECYCLE.map((s) => {
            const active = step === s;
            const permitted = can(`status.${s}` as AgentPermission);
            return (
              <Pressable
                key={s}
                onPress={() => {
                  setStep(s);
                  setSelected([]);
                }}
                style={({ pressed }) => [
                  styles.stepChip,
                  {
                    backgroundColor: active ? c.primary : c.surface,
                    borderColor: active ? c.primary : c.border,
                    opacity: permitted ? (pressed ? 0.85 : 1) : 0.4,
                  },
                ]}>
                {!permitted ? (
                  <Ionicons name="lock-closed" size={11} color={active ? Palette.white : c.textMuted} />
                ) : null}
                <Text style={[styles.stepChipText, { color: active ? Palette.white : c.text }]}>
                  {t(STATUS_LABEL_KEY[s])}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.selectRow}>
          <Text style={[styles.eligible, { color: c.textMuted }]}>
            {eligible.length} / {visible.length}
          </Text>
          <Pressable onPress={selectAll} hitSlop={8}>
            <Text style={[styles.selectAction, { color: c.primary }]}>{t('selectAll')}</Text>
          </Pressable>
          <Pressable onPress={clear} hitSlop={8}>
            <Text style={[styles.selectAction, { color: c.accent }]}>{t('clearSelection')}</Text>
          </Pressable>
        </View>

        {eligible.length ? (
          eligible.map((p) => (
            <ParcelCard
              key={p.id}
              parcel={p}
              selectable
              selected={selected.includes(p.id)}
              onPress={() => toggle(p.id)}
              onLongPress={() => router.push({ pathname: '/agent/parcel/[id]', params: { id: p.id } })}
            />
          ))
        ) : (
          <EmptyState icon="checkmark-done-outline" title={t('statusAlready')} subtitle={t('batchSub')} />
        )}
      </ScrollView>

      {/* Barre de validation */}
      <View
        style={[
          styles.bar,
          Shadow.lg,
          { paddingBottom: insets.bottom + Spacing.md, backgroundColor: c.surface, borderTopColor: c.border },
        ]}>
        <View style={styles.barTop}>
          <Text style={[styles.barCount, { color: c.text }]}>
            {t('batchSelected', { count: selected.length })}
          </Text>
          <Text style={[styles.barStep, { color: c.accent }]}>{t(STATUS_LABEL_KEY[step])}</Text>
        </View>
        <Button
          label={t('batchApply')}
          icon="layers-outline"
          variant="accent"
          disabled={selected.length === 0 || !allowed}
          onPress={() => {
            if (!allowed) {
              Alert.alert(t('noPermission'));
              return;
            }
            if (!selected.length) {
              Alert.alert(t('batchNone'));
              return;
            }
            setConfirmOpen(true);
          }}
        />
      </View>

      {/* Confirmation */}
      <Sheet visible={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('batchConfirmTitle')}>
        <Card style={{ marginBottom: Spacing.lg }}>
          <Text style={[styles.confirmBody, { color: c.text }]}>
            {t('batchConfirmBody', {
              step: t(STATUS_LABEL_KEY[step]),
              count: selected.length,
              date: formatDate(date, lang),
            })}
          </Text>
          <Text style={[styles.confirmHint, { color: c.textMuted }]}>{t(STATUS_HINT_KEY[step])}</Text>
        </Card>

        <Text style={[sheetStyles.label, { color: c.textMuted }]}>{t('stepDate')}</Text>
        <View style={styles.dateRow}>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="AAAA-MM-JJ"
            placeholderTextColor={c.textMuted}
            style={[
              sheetStyles.input,
              { flex: 1, color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border },
            ]}
          />
          <Button
            label={t('useToday')}
            variant="outline"
            size="sm"
            full={false}
            onPress={() => setDate(new Date().toISOString().slice(0, 10))}
            style={{ marginLeft: Spacing.sm }}
          />
        </View>

        <Text style={[sheetStyles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
          {t('addNote')}
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="—"
          placeholderTextColor={c.textMuted}
          style={[sheetStyles.input, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: c.border }]}
        />

        <View style={styles.refs}>
          {selected.slice(0, 12).map((id) => {
            const p = parcels.find((x) => x.id === id);
            return p ? (
              <View key={id} style={[styles.refChip, { backgroundColor: c.primarySoft }]}>
                <Text style={[styles.refText, { color: c.primary }]}>{p.reference}</Text>
              </View>
            ) : null;
          })}
          {selected.length > 12 ? (
            <Text style={[styles.refMore, { color: c.textMuted }]}>+{selected.length - 12}</Text>
          ) : null}
        </View>

        <Button
          label={t('confirm')}
          icon="checkmark-done-outline"
          variant="accent"
          size="lg"
          onPress={run}
          style={{ marginTop: Spacing.xl }}
        />
        <Button
          label={t('cancel')}
          variant="ghost"
          onPress={() => setConfirmOpen(false)}
          style={{ marginTop: Spacing.xs }}
        />
      </Sheet>
    </View>
  );
}

function Filter({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <Text
      suppressHighlighting
      onPress={onPress}
      style={[
        styles.filter,
        { color: active ? Palette.white : c.textMuted, backgroundColor: active ? c.primary : c.surfaceAlt },
      ]}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  filters: { borderBottomWidth: StyleSheet.hairlineWidth },
  filterRow: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  filter: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginRight: Spacing.sm,
    overflow: 'hidden',
  },

  stepBar: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  stepBarLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  stepChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    marginRight: Spacing.sm,
  },
  stepChipText: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 3 },

  content: { padding: Spacing.xl, paddingBottom: 160, flexGrow: 1 },
  selectRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  eligible: { flex: 1, fontSize: FontSize.xs, fontWeight: '700' },
  selectAction: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: Spacing.lg },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barTop: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  barCount: { flex: 1, fontSize: FontSize.sm, fontWeight: '800' },
  barStep: { fontSize: FontSize.sm, fontWeight: '800' },

  confirmBody: { fontSize: FontSize.base, fontWeight: '700', lineHeight: 22 },
  confirmHint: { fontSize: FontSize.xs, marginTop: Spacing.sm, lineHeight: 17 },

  dateRow: { flexDirection: 'row', alignItems: 'center' },
  refs: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Spacing.lg },
  refChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  refText: { fontSize: 10, fontWeight: '700' },
  refMore: { fontSize: FontSize.xs, fontWeight: '700', alignSelf: 'center' },
});
