import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDate } from '@/lib/format';
import type { ApiShipping } from '@/lib/api';

/**
 * Volet maritime d'un colis, côté client.
 *
 * Deux choses : le conteneur — ce que le client cite au téléphone — et
 * l'accès au suivi du navire.
 *
 * Les deux dates d'arrivée ne sont plus ici : elles s'affichent DANS la
 * frise, sous l'étape « Arrivée » (`parcel-timeline.tsx`). Les répéter à
 * deux endroits du même écran donnerait deux sources à consulter pour une
 * seule information, et l'une des deux finirait par diverger.
 */
export function ShippingCard({
  parcelId,
  shipping,
}: {
  parcelId: string;
  shipping?: ApiShipping | null;
}) {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();

  const conteneur = shipping?.containerNumber ?? null;

  return (
    <>
      <SectionTitle title={t('shipTitle')} icon="boat-outline" />
      <Card style={{ marginBottom: Spacing.xl }}>
        {conteneur ? (
          <>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: c.textMuted }]}>{t('shipCarrier')}</Text>
                <Text style={[styles.carrier, { color: c.text }]}>
                  {shipping?.carrierName ?? '—'}
                </Text>
              </View>
              <Ionicons name="boat" size={22} color={c.primary} />
            </View>

            <Text style={[styles.label, { color: c.textMuted, marginTop: Spacing.lg }]}>
              {t('shipContainer')}
            </Text>
            <View style={[styles.box, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
              <Text selectable style={[styles.container, { color: c.primary }]}>
                {conteneur}
              </Text>
            </View>

            {/*
              Le bouton de suivi.

              Il ne se contente plus d'ouvrir la page d'un armateur imposé :
              il mène à l'écran de suivi, où le client choisit lui-même
              l'armateur parmi ceux enregistrés avant de suivre le bateau.
            */}
            <Button
              label={t('shipTrackVessel')}
              icon="navigate-outline"
              variant="primary"
              onPress={() => router.push(`/suivi/${parcelId}`)}
              style={{ marginTop: Spacing.lg }}
            />
            <Text style={[styles.note, { color: c.textMuted, marginTop: Spacing.sm }]}>
              {t('shipTrackVesselHint')}
            </Text>
          </>
        ) : (
          <View style={styles.head}>
            <Ionicons name="hourglass-outline" size={16} color={c.textMuted} />
            <Text style={[styles.empty, { color: c.textMuted }]}>{t('shipNoContainer')}</Text>
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  carrier: { fontSize: FontSize.base, fontWeight: '800' },
  box: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.xs,
  },
  container: { fontSize: FontSize.md, fontWeight: '800', letterSpacing: 1.5 },
  note: { fontSize: FontSize.xs, marginTop: 2, lineHeight: 15 },
  empty: { fontSize: FontSize.sm, marginLeft: Spacing.sm, flex: 1, lineHeight: 19 },
});
