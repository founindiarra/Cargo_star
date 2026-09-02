import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavyHeader } from '@/components/cargo/header';
import { StatusBadge } from '@/components/cargo/status-badge';
import { Button, Card, Field, SectionTitle } from '@/components/cargo/ui';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { formatDate } from '@/lib/format';
import {
  ApiError,
  carrierTrackingUrl,
  parcelsApi,
  type ApiCarrier,
  type ApiTracking,
} from '@/lib/api';
import type { ParcelStatus } from '@/types/parcel';

/**
 * Suivi maritime d'un colis.
 *
 * L'écran fait trois choses, dans cet ordre :
 *
 *   1. il montre ce que le système sait réellement — conteneur, armateur
 *      enregistré, date annoncée, date constatée ;
 *   2. il laisse le client CHOISIR l'armateur parmi ceux enregistrés dans
 *      l'application ;
 *   3. il ouvre le suivi officiel de l'armateur choisi, conteneur
 *      pré-rempli.
 *
 * ── Pourquoi le client choisit ──────────────────────────────────────────
 *
 * L'armateur enregistré par l'agent est proposé d'emblée : c'est le cas
 * courant, et le client n'a rien à faire. Mais tant qu'aucun agent n'a
 * renseigné le conteneur, ou quand un conteneur voyage sous un autre
 * pavillon que prévu, la sélection lui permet d'aller voir ailleurs sans
 * attendre une correction en agence.
 *
 * Ce choix ne modifie jamais le colis : l'armateur enregistré est un
 * constat d'exploitation, la sélection du client une simple destination de
 * consultation. Écrire l'un par-dessus l'autre écraserait un fait par une
 * supposition.
 *
 * L'écran ne dessine pas de navire sur une carte : la position en temps réel
 * demande un abonnement à l'API de l'armateur, et tant qu'il n'y en a pas,
 * la seule donnée honnête est celle de la page officielle.
 *
 * Le jour où les clés d'API sont souscrites, `position` cesse d'être nulle
 * et c'est le seul endroit à compléter.
 */
export default function VesselTrackingScreen() {
  const c = useTheme();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [suivi, setSuivi] = useState<ApiTracking | null>(null);
  const [carriers, setCarriers] = useState<ApiCarrier[]>([]);
  /** L'armateur choisi par le client. `null` = celui enregistré sur le colis. */
  const [choisi, setChoisi] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const donnees = await parcelsApi.tracking(String(id));
      setSuivi(donnees);
      // L'armateur du colis est présélectionné : le cas courant ne demande
      // aucun geste au client.
      setChoisi(donnees.armateur?.id ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('serverUnreachable'));
      setSuivi(null);
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void charger();
  }, [charger]);

  /*
   * La liste des armateurs se charge à part : elle n'a rien à voir avec ce
   * colis-ci, et son échec ne doit pas priver le client des dates et du
   * conteneur.
   */
  useEffect(() => {
    let vivant = true;

    parcelsApi
      .carriers()
      .then((liste) => {
        if (vivant) setCarriers(liste);
      })
      .catch(() => {
        if (vivant) setCarriers([]);
      });

    return () => {
      vivant = false;
    };
  }, []);

  /**
   * L'écart entre la date annoncée et la date constatée.
   *
   * C'est la seule chose que le client veut vraiment savoir : le bateau
   * est-il en retard, et de combien. Tant qu'il n'est pas arrivé, on ne
   * calcule rien — un retard supposé n'est pas un retard.
   */
  const ecart = (() => {
    if (!suivi?.eta || !suivi.arrivee_reelle) return null;

    const annonce = new Date(suivi.eta).getTime();
    const reel = new Date(suivi.arrivee_reelle).getTime();
    if (Number.isNaN(annonce) || Number.isNaN(reel)) return null;

    return Math.round((reel - annonce) / 86_400_000);
  })();

  /**
   * L'armateur retenu et l'adresse à ouvrir.
   *
   * Si le client en a choisi un, on compose l'adresse à partir de SON
   * gabarit. Sinon on garde celle que le serveur a construite pour
   * l'armateur enregistré : elle est déjà prête et fait autorité.
   */
  const armateurRetenu = carriers.find((a) => a.id === choisi) ?? null;

  const adresseSuivi = (() => {
    if (!suivi?.conteneur) return null;
    if (armateurRetenu) return carrierTrackingUrl(armateurRetenu, suivi.conteneur);

    return suivi.tracking_url;
  })();

  const nomRetenu = armateurRetenu?.nom ?? suivi?.armateur?.nom ?? '';
  const maritime = suivi?.maritime;
  const maritimePosition = maritime?.position;
  const vessel = maritime?.vessel;
  const destination = maritime?.destination;
  const predictiveEta = maritime?.predictive_eta;

  /*
   * L'explication du serveur nomme l'armateur ENREGISTRÉ sur le colis. Dès
   * que le client en choisit un autre, elle se contredirait à l'écran — on
   * la recompose alors avec celui qu'il vient de choisir.
   */
  const indisponible =
    armateurRetenu && armateurRetenu.id !== suivi?.armateur?.id
      ? t('shipPositionUnavailable').replace('{carrier}', armateurRetenu.nom)
      : suivi?.position_indisponible;

  const ouvrirSuiviArmateur = async () => {
    if (!adresseSuivi) return;
    await WebBrowser.openBrowserAsync(adresseSuivi);
  };

  // Les prioritaires — Maersk, MSC — en tête : ce sont ceux qu'on suit le
  // plus souvent, et les dérouler à chaque fois coûterait plus que le rang.
  const ordonnes = [...carriers].sort((a, b) => Number(b.prioritaire) - Number(a.prioritaire));

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <NavyHeader title={t('shipTitle')} subtitle={suivi?.reference ?? String(id)} back />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color={c.primary} />
            <Text style={[styles.stateText, { color: c.textMuted }]}>{t('loading')}</Text>
          </View>
        ) : null}

        {!loading && error ? (
          <Card>
            <View style={styles.row}>
              <Ionicons name="alert-circle" size={16} color={c.accent} />
              <Text style={[styles.stateText, { color: c.text, marginLeft: Spacing.sm, flex: 1 }]}>
                {error}
              </Text>
            </View>
            <Pressable onPress={charger} hitSlop={8} style={styles.retry}>
              <Ionicons name="refresh" size={14} color={c.primary} />
              <Text style={[styles.retryText, { color: c.primary }]}>{t('retry')}</Text>
            </Pressable>
          </Card>
        ) : null}

        {suivi ? (
          <>
            <SectionTitle title={t('shipContainer')} icon="cube-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              {suivi.conteneur ? (
                <>
                  <View style={styles.headRow}>
                    <Field
                      label={t('shipCarrier')}
                      value={suivi.armateur?.nom ?? '—'}
                      icon="boat-outline"
                    />
                    <StatusBadge status={suivi.statut as ParcelStatus} />
                  </View>

                  <Text style={[styles.label, { color: c.textMuted }]}>{t('shipContainer')}</Text>
                  <View style={[styles.containerBox, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
                    <Text selectable style={[styles.container, { color: c.primary }]}>
                      {suivi.conteneur}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.row}>
                  <Ionicons name="hourglass-outline" size={16} color={c.textMuted} />
                  <Text style={[styles.stateText, { color: c.textMuted, marginLeft: Spacing.sm, flex: 1 }]}>
                    {t('shipNoContainer')}
                  </Text>
                </View>
              )}
            </Card>

            {/*
              Les deux dates, côte à côte et jamais confondues : celle que
              l'armateur annonce, et celle qui s'est produite.
            */}
            <SectionTitle title={t('statusArrived')} icon="calendar-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              <View style={styles.dateRow}>
                <View style={styles.dateCell}>
                  <Text style={[styles.dateLabel, { color: c.textMuted }]}>{t('shipEta')}</Text>
                  <Text style={[styles.dateValue, { color: c.text }]}>
                    {suivi.eta ? formatDate(suivi.eta, lang) : '—'}
                  </Text>
                  <Text style={[styles.dateNote, { color: c.textMuted }]}>{t('shipEtaSource')}</Text>
                  {predictiveEta ? (
                    <Text style={[styles.predictive, { color: c.primary }]}>Prédictive : {formatDate(predictiveEta, lang)}</Text>
                  ) : null}
                </View>

                <View style={[styles.separator, { backgroundColor: c.border }]} />

                <View style={styles.dateCell}>
                  <Text style={[styles.dateLabel, { color: c.textMuted }]}>{t('shipRealArrival')}</Text>
                  <Text
                    style={[
                      styles.dateValue,
                      { color: suivi.arrivee_reelle ? '#15803D' : c.textMuted },
                    ]}>
                    {suivi.arrivee_reelle ? formatDate(suivi.arrivee_reelle, lang) : '—'}
                  </Text>
                  <Text style={[styles.dateNote, { color: c.textMuted }]}>
                    {suivi.arrivee_reelle ? '' : t('shipPending')}
                  </Text>
                </View>
              </View>

              {ecart !== null ? (
                <Text
                  style={[
                    styles.ecart,
                    { color: ecart > 0 ? c.accent : '#15803D', borderTopColor: c.border },
                  ]}>
                  {ecart > 0
                    ? t('shipDelayed').replace('{days}', String(ecart))
                    : t('shipOnTime')}
                </Text>
              ) : null}
            </Card>

            {/*
              Le choix de l'armateur, puis le suivi.

              La sélection est locale à cet écran : elle décide où l'on
              regarde, pas ce que le colis est. L'armateur enregistré par
              l'agent reste marqué comme tel juste au-dessus.
            */}
            <SectionTitle title={t('shipChooseCarrier')} icon="boat-outline" />
            <Card style={{ marginBottom: Spacing.xl }}>
              <Text style={[styles.stateText, { color: c.textMuted, marginTop: 0 }]}>
                {t('shipChooseCarrierHint')}
              </Text>

              {ordonnes.length === 0 ? (
                <Text style={[styles.stateText, { color: c.textMuted }]}>{t('shipNoCarriers')}</Text>
              ) : (
                <View style={styles.carriers}>
                  {ordonnes.map((a, i) => {
                    const actif = choisi === a.id;
                    const duColis = suivi.armateur?.id === a.id;

                    return (
                      <View
                        key={a.id}
                        style={[
                          styles.carrierRow,
                          {
                            borderBottomColor: c.border,
                            borderBottomWidth:
                              i === ordonnes.length - 1 ? 0 : StyleSheet.hairlineWidth,
                          },
                        ]}>
                        <View
                          style={[
                            styles.carrierIcon,
                            { backgroundColor: actif ? c.primary : c.surfaceAlt },
                          ]}>
                          <Ionicons
                            name="boat"
                            size={15}
                            color={actif ? '#FFFFFF' : c.textMuted}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text style={[styles.carrierName, { color: c.text }]} numberOfLines={1}>
                            {a.nom}
                          </Text>
                          <Text style={[styles.carrierMeta, { color: c.textMuted }]} numberOfLines={1}>
                            {a.code ? `${a.code}` : ''}
                            {/* La mention de l'armateur du colis remplace la
                                coche : elle dit POURQUOI celui-là est proposé
                                en premier, ce qu'un symbole ne dit pas. */}
                            {duColis ? `${a.code ? ' · ' : ''}${t('shipCarrierOfParcel')}` : ''}
                          </Text>
                        </View>

                        {/*
                          Le bouton « Sélectionner » : c'est lui qui arme le
                          suivi. Une ligne entière cliquable laisserait le
                          client deviner qu'elle l'est ; un bouton nommé dit
                          ce qu'il fait.
                        */}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: actif }}
                          accessibilityLabel={`${t('select')} ${a.nom}`}
                          onPress={() => setChoisi(a.id)}
                          disabled={actif}
                          style={({ pressed }) => [
                            styles.carrierPick,
                            {
                              backgroundColor: actif ? c.primarySoft : c.primary,
                              borderColor: actif ? c.primary : c.primary,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}>
                          {actif ? (
                            <Ionicons
                              name="checkmark"
                              size={13}
                              color={c.primary}
                              style={{ marginRight: 3 }}
                            />
                          ) : null}
                          <Text
                            style={[
                              styles.carrierPickText,
                              { color: actif ? c.primary : '#FFFFFF' },
                            ]}>
                            {actif ? t('selected') : t('select')}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}

              {suivi.armateur ? (
                <Text style={[styles.assigned, { color: c.textMuted }]}>
                  {t('shipAssignedCarrier')} : {suivi.armateur.nom}
                </Text>
              ) : null}
            </Card>

            <SectionTitle title={t('shipTrackVessel')} icon="navigate-outline" />
            <Card>
              <View style={styles.infoGrid}>
                <Field label="Statut maritime" value={maritime?.status ?? suivi.statut ?? '—'} icon="pulse-outline" />
                <Field
                  label="Destination / lieu"
                  value={[destination?.name, destination?.country].filter(Boolean).join(', ') || maritimePosition?.location || '—'}
                  icon="location-outline"
                />
                <Field
                  label="Position"
                  value={
                    maritimePosition?.lat !== null && maritimePosition?.lat !== undefined &&
                    maritimePosition?.lon !== null && maritimePosition?.lon !== undefined
                      ? `${maritimePosition.lat}, ${maritimePosition.lon}`
                      : suivi.position
                        ? `${suivi.position.lat}, ${suivi.position.lon}`
                        : '—'
                  }
                  icon="navigate-outline"
                />
                <Field
                  label="Fraîcheur position"
                  value={maritimePosition?.freshness ?? (maritimePosition?.updated_at ? formatDate(maritimePosition.updated_at, lang) : suivi.position?.maj ?? '—')}
                  icon="time-outline"
                />
                <Field label="Navire" value={vessel?.name ?? suivi.position?.navire ?? '—'} icon="boat-outline" />
                <Field label="IMO / MMSI" value={[vessel?.imo && `IMO ${vessel.imo}`, vessel?.mmsi && `MMSI ${vessel.mmsi}`].filter(Boolean).join(' · ') || '—'} icon="finger-print-outline" />
              </View>

              {!maritimePosition && !suivi.position && (maritime?.message || indisponible) ? (
                <Text style={[styles.stateText, { color: c.textMuted }]}>{maritime?.message || indisponible}</Text>
              ) : null}

              {maritime?.cached ? (
                <Text style={[styles.cacheNote, { color: c.textMuted }]}>Données SafeCube issues du cache.</Text>
              ) : null}

              {maritime?.events?.length ? (
                <View style={[styles.events, { borderTopColor: c.border }]}>
                  <Text style={[styles.label, { color: c.textMuted }]}>Événements maritimes</Text>
                  {maritime.events.map((event, index) => (
                    <View key={`${event.occurred_at ?? 'event'}-${index}`} style={styles.eventRow}>
                      <View style={[styles.eventDot, { backgroundColor: c.primary }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.eventTitle, { color: c.text }]}>{event.description ?? event.status ?? 'Événement'}</Text>
                        <Text style={[styles.eventMeta, { color: c.textMuted }]}>
                          {[event.location, event.occurred_at ? formatDate(event.occurred_at, lang) : null].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {adresseSuivi ? (
                <Button
                  label={`Lien officiel ${nomRetenu || 'armateur'}`}
                  icon="open-outline"
                  variant="ghost"
                  onPress={ouvrirSuiviArmateur}
                  style={{ marginTop: Spacing.lg }}
                />
              ) : null}
            </Card>

            <Button
              label={t('back')}
              variant="ghost"
              icon="arrow-back-outline"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              style={{ marginTop: Spacing.xl }}
            />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.xl, paddingBottom: Spacing.huge },
  state: { alignItems: 'center', paddingVertical: Spacing.huge },
  stateText: { fontSize: FontSize.sm, lineHeight: 20, marginTop: Spacing.sm, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center' },
  retry: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md },
  retryText: { fontSize: FontSize.sm, fontWeight: '700', marginLeft: Spacing.xs },

  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  containerBox: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  container: { fontSize: FontSize.md, fontWeight: '800', letterSpacing: 1.5 },

  carriers: { marginTop: Spacing.md },
  carrierRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md },
  carrierIcon: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  carrierName: { fontSize: FontSize.sm, fontWeight: '700' },
  carrierMeta: { fontSize: FontSize.xs, marginTop: 1 },
  carrierPick: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 7,
    paddingHorizontal: Spacing.md,
    marginLeft: Spacing.sm,
  },
  carrierPickText: { fontSize: FontSize.xs, fontWeight: '800' },
  assigned: { fontSize: FontSize.xs, marginTop: Spacing.md, lineHeight: 16 },

  dateRow: { flexDirection: 'row', alignItems: 'flex-start' },
  dateCell: { flex: 1 },
  separator: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: Spacing.md },
  dateLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  dateValue: { fontSize: FontSize.base, fontWeight: '800' },
  dateNote: { fontSize: FontSize.xs, marginTop: 2, lineHeight: 15 },
  predictive: { fontSize: FontSize.xs, fontWeight: '700', marginTop: Spacing.xs },
  infoGrid: { gap: Spacing.md },
  cacheNote: { fontSize: FontSize.xs, marginTop: Spacing.md, fontStyle: 'italic' },
  events: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: Spacing.lg, paddingTop: Spacing.md },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: Spacing.md },
  eventDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5, marginRight: Spacing.sm },
  eventTitle: { fontSize: FontSize.sm, fontWeight: '700' },
  eventMeta: { fontSize: FontSize.xs, lineHeight: 16, marginTop: 2 },
  ecart: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
