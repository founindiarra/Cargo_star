/**
 * ADRESSE DE L'ENTREPÔT DE RÉCEPTION — CHINE
 *
 * C'est l'adresse que le client colle dans le champ « livraison » de 1688,
 * Taobao ou Alibaba au moment de commander. Elle est en chinois parce que
 * c'est le transporteur chinois qui la lit : la traduire la rendrait
 * inutilisable.
 *
 * ── Le 唛头 (mark) ──────────────────────────────────────────────────────
 *
 * L'entrepôt refuse tout colis sans marque. Le format imposé est :
 *
 *     ST225 + nom du client + téléphone à l'étranger + nom du produit
 *
 * C'est cette marque qui rattache un carton anonyme à un client. Elle est
 * donc composée à partir du profil connecté, jamais saisie à la main : un
 * client qui recopie mal son propre nom perd son colis.
 */

/** Préfixe imposé par l'entrepôt, commun à tous les clients. */
export const MARK_PREFIX = 'ST225';

export interface Warehouse {
  /** Identifiant de l'agence de départ correspondante */
  agencyId: string;
  recipient: string;
  phone: string;
  postalCode: string;
  address: string;
  /** Consigne affichée telle quelle — elle fait partie de l'adresse */
  notice: string;
  hours: string;
}

export const WAREHOUSE: Warehouse = {
  agencyId: 'foshan',
  recipient: '陈生Ben',
  phone: '15622156122',
  postalCode: '510000',
  address: '广东省佛山市南海区里水镇海南洲工业区 48 号 B栋102',
  notice: '请务必在外包装上写上唛头：ST225+外国人姓名+外国人国外电话+商品名（无唛头拒收）',
  hours: '上班时间：9:00-18:00（周日不上班）节假日休息另行通知',
};

/**
 * Compose la marque d'un client.
 *
 * Le téléphone est réduit à ses chiffres : l'entrepôt le recopie à la main
 * sur le carton, et les espaces et parenthèses s'y perdent de toute façon.
 * Le nom du produit reste au client — il change à chaque commande.
 */
export function buildMark(name: string, phone?: string, product?: string): string {
  // Le « + » sépare les morceaux du marquage : celui de l'indicatif
  // international en produirait un second d'affilée, et l'entrepôt lirait
  // un champ vide au milieu.
  const numero = (phone ?? '').replace(/\D/g, '');

  const morceaux = [
    MARK_PREFIX,
    name.trim().toUpperCase(),
    numero,
    (product ?? '').trim(),
  ].filter((m) => m.length > 0);

  return morceaux.join('+');
}

/**
 * Le bloc complet à coller sur la plateforme d'achat.
 *
 * Les étiquettes sont en chinois : le destinataire de ce texte est le
 * vendeur chinois, pas le client. La marque est répétée en clair à la fin
 * pour que le client la retrouve d'un coup d'œil sans lire le chinois.
 */
export function warehouseBlock(mark: string): string {
  const w = WAREHOUSE;

  return [
    `收货人：${w.recipient}`,
    `联系电话：${w.phone}`,
    `邮政编码：${w.postalCode}`,
    `收货地址：${w.address}`,
    '',
    w.notice,
    `唛头：${mark}`,
    '',
    `备注信息：${w.hours}`,
  ].join('\n');
}
