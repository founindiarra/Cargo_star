import type { Ionicons } from '@expo/vector-icons';
import React from 'react';

import { Palette } from '@/constants/theme';
import type { TranslationKey } from '@/i18n/translations';
import type { ParcelStatus, TransportMode } from '@/types/parcel';
import { LIFECYCLE, lifecycleFor } from '@/types/parcel';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/* ------------------------------------------------------------------ */
/*  Libellés                                                           */
/* ------------------------------------------------------------------ */

export const STATUS_LABEL_KEY: Record<ParcelStatus, TranslationKey> = {
  awaiting: 'statusAwaiting',
  preparation: 'statusPreparation',
  received: 'statusReceived',
  departed: 'statusDeparted',
  arrived: 'statusArrived',
  collected: 'statusCollected',
};

/** Description de ce que représente concrètement l'étape */
export const STATUS_HINT_KEY: Record<ParcelStatus, TranslationKey> = {
  awaiting: 'statusAwaitingHint',
  preparation: 'statusPreparationHint',
  received: 'statusReceivedHint',
  departed: 'statusDepartedHint',
  arrived: 'statusArrivedHint',
  collected: 'statusCollectedHint',
};

/** Libellé de l'action agent correspondant à l'étape */
export const STATUS_ACTION_KEY: Record<ParcelStatus, TranslationKey> = {
  // L'étape zéro n'est jamais « posée » par le personnel : c'est l'état de
  // départ d'une déclaration client. L'action affichée est donc celle qui
  // la fait sortir de cet état.
  awaiting: 'actionReceive',
  preparation: 'actionPrepare',
  received: 'actionReceive',
  departed: 'actionDepart',
  arrived: 'actionArrive',
  collected: 'actionCollect',
};

export const MODE_LABEL_KEY: Record<TransportMode, TranslationKey> = {
  air: 'modeAir',
  sea: 'modeSea',
  groupage: 'modeGroupage',
};

/* ------------------------------------------------------------------ */
/*  Icônes et couleurs                                                 */
/* ------------------------------------------------------------------ */

export const STATUS_ICON: Record<ParcelStatus, IconName> = {
  // Un sablier : le colis est annoncé, on l'attend.
  awaiting: 'hourglass-outline',
  preparation: 'cube-outline',
  received: 'file-tray-full-outline',
  departed: 'boat-outline',
  arrived: 'location-outline',
  collected: 'checkmark-done-outline',
};

export const MODE_ICON: Record<TransportMode, IconName> = {
  air: 'airplane',
  sea: 'boat',
  groupage: 'albums',
};

export const STATUS_COLOR: Record<ParcelStatus, { fg: string; bg: string }> = {
  // Volontairement plus pâle que « Préparation » : à ce stade, rien n'a
  // encore commencé de notre côté.
  awaiting: { fg: Palette.gray500, bg: Palette.gray100 },
  preparation: { fg: Palette.gray600, bg: Palette.gray100 },
  received: { fg: Palette.violet, bg: Palette.violet100 },
  departed: { fg: Palette.navy, bg: Palette.navy100 },
  arrived: { fg: Palette.cyan, bg: Palette.cyan100 },
  collected: { fg: Palette.green, bg: Palette.green100 },
};

/* ------------------------------------------------------------------ */
/*  Progression                                                        */
/* ------------------------------------------------------------------ */

/**
 * Avancement de 0 à 1 dans le cycle effectif du colis.
 * Lorsque la préparation est sautée, le cycle ne compte que 4 étapes.
 */
export function statusProgress(status: ParcelStatus, preparationSkipped = false): number {
  const cycle = lifecycleFor(preparationSkipped);
  const i = cycle.indexOf(status);
  if (i < 0) return 0;
  return (i + 1) / cycle.length;
}

export function statusRank(status: ParcelStatus): number {
  // « À recevoir » précède tout le reste : c'est l'étape zéro. `indexOf`
  // rendrait -1, ce qui trierait juste par accident ; on le dit.
  if (status === 'awaiting') return -1;

  return LIFECYCLE.indexOf(status);
}

/** La permission agent requise pour appliquer cette étape */
export function permissionForStatus(status: ParcelStatus) {
  return `status.${status}` as const;
}
