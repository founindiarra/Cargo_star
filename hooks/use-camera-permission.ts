import { useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useMemo } from 'react';
import { Alert, Linking, Platform } from 'react-native';

import type { TranslationKey } from '@/i18n/translations';

/**
 * AUTORISATION D'ACCÈS À LA CAMÉRA
 *
 * Deux modules demandent la caméra dans CARGO STAR : `expo-camera` pour le
 * scan des étiquettes, `expo-image-picker` pour la photo d'un colis. Ils
 * tiennent chacun leur propre objet d'autorisation, mais interrogent la même
 * autorisation système : ce qui est accordé à l'un vaut pour l'autre.
 *
 * ── Ce que ce fichier ajoute ────────────────────────────────────────────
 *
 * Demander la permission ne suffit pas. Un refus a deux formes très
 * différentes, et les confondre laisse l'utilisateur bloqué :
 *
 *   • refus simple — `canAskAgain` reste vrai : redemander rouvre la boîte
 *     de dialogue du système, il suffit donc de réessayer ;
 *
 *   • refus définitif — `canAskAgain` est faux : redemander ne fait plus
 *     RIEN. Aucune boîte ne s'ouvre, la promesse se résout immédiatement, et
 *     l'écran ne bouge pas. L'utilisateur appuie sur « Autoriser » en boucle
 *     sans comprendre. La seule issue passe par les réglages du téléphone,
 *     et c'est ce que propose `promptSettings`.
 *
 * C'est ce second cas — celui qui se produit à la deuxième utilisation, pas
 * à la première — qui justifie ce fichier.
 */

/** L'état de l'autorisation, tel que l'écran a besoin de le connaître. */
export type CameraAccess =
  /** Accordée : la caméra peut s'ouvrir */
  | 'granted'
  /** Jamais demandée : la boîte du système s'ouvrira au premier appel */
  | 'undetermined'
  /** Refusée, mais redemandable */
  | 'denied'
  /** Refusée définitivement : seuls les réglages du téléphone débloquent */
  | 'blocked'
  /** Pas de caméra ici — le navigateur de l'export web, par exemple */
  | 'unsupported';

type Translate = (key: TranslationKey) => string;

/**
 * Propose d'ouvrir les réglages du téléphone.
 *
 * Appelée seulement quand `canAskAgain` est faux : dans tous les autres cas,
 * une nouvelle demande suffit et envoyer l'utilisateur dans les réglages
 * serait une corvée inutile.
 */
/**
 * Ouvre la fiche de l'application dans les réglages du téléphone.
 *
 * À utiliser quand l'écran a DÉJÀ expliqué pourquoi : dans ce cas, faire
 * précéder l'ouverture d'une alerte qui répète la même chose est une étape
 * de trop.
 */
export function openAppSettings(): void {
  if (Platform.OS === 'web') return;
  void Linking.openSettings();
}

export function promptSettings(t: Translate): void {
  // `openSettings` n'existe pas dans un navigateur : l'autorisation s'y
  // gère depuis la barre d'adresse, et proposer un bouton mort serait pire
  // que de ne rien proposer.
  if (Platform.OS === 'web') {
    Alert.alert(t('cameraBlocked'), t('cameraBlockedWeb'));
    return;
  }

  Alert.alert(t('cameraBlocked'), t('cameraBlockedSub'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('openSettings'), onPress: () => void Linking.openSettings() },
  ]);
}

/**
 * L'autorisation caméra pour le scanner (`expo-camera`).
 *
 * `ask()` renvoie `true` si la caméra est utilisable après l'appel. Quand
 * elle ne l'est pas et que le refus est définitif, l'utilisateur s'est vu
 * proposer les réglages — l'écran appelant n'a rien à afficher de plus.
 */
export function useCameraAccess() {
  const [permission, request] = useCameraPermissions();

  const access = useMemo<CameraAccess>(() => {
    if (Platform.OS === 'web') return 'unsupported';
    if (!permission) return 'undetermined';
    if (permission.granted) return 'granted';
    if (permission.status === 'undetermined') return 'undetermined';

    return permission.canAskAgain ? 'denied' : 'blocked';
  }, [permission]);

  const ask = useCallback(
    async (t: Translate): Promise<boolean> => {
      if (Platform.OS === 'web') return false;

      // Refus définitif : inutile de redemander, le système ne montrerait
      // aucune boîte et l'écran resterait figé sans explication.
      if (permission && !permission.granted && !permission.canAskAgain) {
        promptSettings(t);
        return false;
      }

      const suivant = await request();
      if (suivant.granted) return true;

      if (!suivant.canAskAgain) promptSettings(t);

      return false;
    },
    [permission, request],
  );

  return { access, granted: access === 'granted', ask };
}

/**
 * L'autorisation caméra pour la prise de photo (`expo-image-picker`).
 *
 * On relit l'état avant de demander : si l'autorisation a déjà été accordée
 * — par le scanner, par exemple —, `requestCameraPermissionsAsync` ne
 * montrerait rien mais coûterait un aller-retour au système à chaque photo.
 */
export async function ensureCameraAccess(t: Translate): Promise<boolean> {
  const actuel = await ImagePicker.getCameraPermissionsAsync();
  if (actuel.granted) return true;

  const suivant = actuel.canAskAgain ? await ImagePicker.requestCameraPermissionsAsync() : actuel;
  if (suivant.granted) return true;

  if (!suivant.canAskAgain) {
    promptSettings(t);
  } else {
    // Refus simple : on le dit sans envoyer dans les réglages, puisque la
    // prochaine tentative rouvrira la boîte du système.
    Alert.alert(t('scanPermission'), t('scanPermissionSub'));
  }

  return false;
}

/** Même logique pour la galerie : c'est une autorisation distincte. */
export async function ensureLibraryAccess(t: Translate): Promise<boolean> {
  const actuel = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (actuel.granted) return true;

  const suivant = actuel.canAskAgain
    ? await ImagePicker.requestMediaLibraryPermissionsAsync()
    : actuel;
  if (suivant.granted) return true;

  if (!suivant.canAskAgain) {
    promptSettings(t);
  } else {
    Alert.alert(t('libraryPermission'), t('libraryPermissionSub'));
  }

  return false;
}
