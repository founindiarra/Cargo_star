import { ApiError, filesApi } from '@/lib/api';

/**
 * TÉLÉVERSEMENT DES PHOTOS AVANT DE LES ENVOYER AU MÉTIER
 *
 * `PhotoPicker` rend des adresses locales — `file:///data/user/0/…/IMG_42.jpg`.
 * Elles désignent un fichier sur CE téléphone, et nulle part ailleurs.
 *
 * Les envoyer telles quelles au serveur, ce que faisait la déclaration de
 * colis, produit une ligne en base qui pointe vers un fichier que personne
 * ne peut ouvrir : ni l'agent de Foshan qui cherche à reconnaître le carton,
 * ni le client lui-même une fois l'application réinstallée. La photo a
 * l'air d'être là — elle s'affiche sur le téléphone qui l'a prise — et elle
 * n'existe pour personne d'autre. C'est le pire des cas : une panne
 * invisible pour celui qui la provoque.
 *
 * Ce module fait l'étape manquante : il dépose les fichiers sur le serveur
 * et rend les adresses publiques, les seules qui aient un sens en base.
 */

/** Le nom de fichier tel qu'il apparaîtra dans le dossier du serveur. */
function nameOf(uri: string, index: number): string {
  const dernier = uri.split('/').pop() ?? '';
  const propre = dernier.split('?')[0];

  // Certaines galeries rendent une adresse sans extension lisible. On en
  // pose une plutôt que de laisser le serveur refuser un fichier sans
  // extension — il valide l'extension ET le type réel.
  return /\.[a-z0-9]{3,4}$/i.test(propre) ? propre : `photo-${Date.now()}-${index}.jpg`;
}

/** Le type MIME déduit de l'extension, pour l'en-tête du formulaire. */
function typeOf(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? 'jpg';

  return (
    {
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      heic: 'image/heic',
    }[ext] ?? 'image/jpeg'
  );
}

export interface UploadOutcome {
  /** Les adresses publiques, dans l'ordre où les fichiers ont été donnés */
  urls: string[];
  /** Nombre de photos que le serveur a refusées ou qui n'ont pas pu partir */
  failed: number;
  /** Message du serveur sur le premier échec, s'il y en a un */
  message: string | null;
}

/**
 * Dépose des photos sur le serveur et rend leurs adresses.
 *
 * Les échecs ne font pas échouer l'ensemble : sur un réseau ivoirien, une
 * photo sur cinq qui ne passe pas est ordinaire. Perdre les quatre autres
 * parce que la cinquième a échoué obligerait le client à tout recommencer,
 * et il ne recommencerait pas. On rend donc ce qui est passé, et on dit
 * combien ne sont pas passées — l'écran décide quoi en faire.
 *
 * @param reference référence du colis ou de la réclamation, pour retrouver
 *                  les fichiers côté serveur (`upload.php?action=list`)
 */
export async function uploadPhotos(uris: string[], reference?: string): Promise<UploadOutcome> {
  const urls: string[] = [];
  let failed = 0;
  let message: string | null = null;

  for (const [index, uri] of uris.entries()) {
    // Déjà une adresse publique : cette photo a été téléversée à un tour
    // précédent, ou vient du serveur. On la garde telle quelle.
    if (/^https?:\/\//i.test(uri)) {
      urls.push(uri);
      continue;
    }

    const name = nameOf(uri, index);

    try {
      const fichier = await filesApi.upload({ uri, name, type: typeOf(name) }, reference);
      urls.push(fichier.url);
    } catch (error) {
      failed += 1;
      if (message === null) {
        message = error instanceof ApiError ? error.message : 'Envoi de la photo impossible.';
      }
    }
  }

  return { urls, failed, message };
}
