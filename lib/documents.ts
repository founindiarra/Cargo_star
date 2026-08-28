import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { qrPayload } from '@/lib/references';
import { qrToSvg } from '@/lib/qrcode';
import type { Agency } from '@/types/agency';
import type { Parcel } from '@/types/parcel';

const NAVY = '#1E3A8A';
const RED = '#DC2626';

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const money = (n: number) => `$${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`;
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

const BASE_CSS = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif; color: #111827; margin: 0; padding: 28px; }
  .brand { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid ${RED}; padding-bottom: 14px; }
  .brand h1 { margin: 0; font-size: 22px; letter-spacing: 2px; color: ${NAVY}; }
  .brand .tag { margin: 2px 0 0; font-size: 10px; letter-spacing: 1px; color: #6B7280; text-transform: uppercase; }
  .doc-type { text-align: right; }
  .doc-type .label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #6B7280; }
  .doc-type .ref { font-size: 17px; font-weight: 800; color: ${NAVY}; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: ${NAVY}; margin: 22px 0 8px; padding-left: 8px; border-left: 3px solid ${RED}; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  td, th { padding: 7px 8px; text-align: left; vertical-align: top; }
  .grid td { border-bottom: 1px solid #F3F4F6; }
  .grid td.k { color: #6B7280; width: 38%; }
  .grid td.v { font-weight: 600; }
  .amounts th { background: ${NAVY}; color: #fff; font-size: 10px; text-transform: uppercase; letter-spacing: .6px; }
  .amounts td { border-bottom: 1px solid #E5E7EB; }
  .amounts .num { text-align: right; font-variant-numeric: tabular-nums; }
  .amounts tr.total td { border-top: 2px solid ${NAVY}; border-bottom: none; font-weight: 800; font-size: 14px; color: ${NAVY}; }
  .amounts tr.discount td { color: ${RED}; }
  .stamp { display: inline-block; margin-top: 14px; padding: 8px 18px; border: 3px solid; border-radius: 6px; font-weight: 800; font-size: 15px; letter-spacing: 2px; text-transform: uppercase; }
  .paid { color: #15803D; border-color: #15803D; }
  .unpaid { color: ${RED}; border-color: ${RED}; }
  .partial { color: #B45309; border-color: #B45309; }
  .foot { margin-top: 26px; padding-top: 12px; border-top: 1px solid #E5E7EB; font-size: 9px; color: #9CA3AF; line-height: 1.6; }
`;

function brandHeader(label: string, reference: string): string {
  return `<div class="brand">
    <div><h1>CARGO STAR</h1><p class="tag">Import &bull; Export &bull; Global Solutions</p></div>
    <div class="doc-type"><div class="label">${escape(label)}</div><div class="ref">${escape(reference)}</div></div>
  </div>`;
}

function paymentStamp(parcel: Parcel): string {
  const map = { paid: ['paid', 'PAYÉ'], partial: ['partial', 'PARTIEL'], unpaid: ['unpaid', 'NON PAYÉ'] } as const;
  const [cls, label] = map[parcel.payment.status];
  return `<span class="stamp ${cls}">${label}</span>`;
}

/* ------------------------------------------------------------------ */
/*  Facture                                                            */
/* ------------------------------------------------------------------ */

export function invoiceHtml(parcel: Parcel, origin?: Agency, destination?: Agency): string {
  const p = parcel.pricing;
  const unitLabel = p.unit === 'kg' ? 'kg' : 'CBM';
  const modeLabel = { sea: 'Maritime', air: 'Aérien', groupage: 'Groupage' }[p.mode];

  const rows: string[] = [
    `<tr><td>Transport ${escape(modeLabel)} — ${p.measure.toLocaleString('fr-FR')} ${unitLabel} × ${money(p.unitRate)} / ${unitLabel}</td><td class="num">${money(p.baseAmount)}</td></tr>`,
  ];
  if (p.handlingFee > 0) {
    rows.push(`<tr><td>Frais de dossier</td><td class="num">${money(p.handlingFee)}</td></tr>`);
  }
  if (p.discountAmount > 0) {
    rows.push(
      `<tr class="discount"><td>Remise ${p.discountPercent}%${p.discountReason ? ` — ${escape(p.discountReason)}` : ''}</td><td class="num">−${money(p.discountAmount)}</td></tr>`,
    );
  }
  if (p.manualTotal !== undefined) {
    rows.push(`<tr><td>Montant calculé</td><td class="num">${money(p.computedTotal)}</td></tr>`);
    rows.push(
      `<tr><td>Prix ajusté manuellement${p.manualReason ? ` — ${escape(p.manualReason)}` : ''}${p.manualBy ? ` (${escape(p.manualBy)})` : ''}</td><td class="num">${money(p.manualTotal)}</td></tr>`,
    );
  }
  rows.push(`<tr class="total"><td>Total dû</td><td class="num">${money(p.total)}</td></tr>`);

  const payments = parcel.payment.entries.length
    ? `<h2>Règlements</h2><table class="amounts"><thead><tr><th>Date</th><th>Moyen</th><th class="num">Montant</th></tr></thead><tbody>${parcel.payment.entries
        .map(
          (e) =>
            `<tr><td>${day(e.date)}</td><td>${escape(
              { cash: 'Espèces', mobile_money: 'Mobile Money', transfer: 'Virement', card: 'Carte' }[e.method],
            )}${e.agentName ? ` — ${escape(e.agentName)}` : ''}</td><td class="num">${money(e.amount)}</td></tr>`,
        )
        .join('')}<tr class="total"><td colspan="2">Reste à payer</td><td class="num">${money(parcel.payment.balance)}</td></tr></tbody></table>`
    : `<h2>Règlements</h2><p style="font-size:12px;color:#6B7280;margin:0">Aucun règlement enregistré. Reste à payer : <strong>${money(parcel.payment.balance)}</strong>.</p>`;

  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><style>${BASE_CSS}</style></head><body>
    ${brandHeader('Facture', parcel.reference)}

    <h2>Destinataire</h2>
    <table class="grid">
      <tr><td class="k">Nom</td><td class="v">${escape(parcel.recipient.name)}</td></tr>
      <tr><td class="k">Téléphone</td><td class="v">${escape(parcel.recipient.phone)}</td></tr>
      ${parcel.recipient.email ? `<tr><td class="k">E-mail</td><td class="v">${escape(parcel.recipient.email)}</td></tr>` : ''}
      <tr><td class="k">Ville</td><td class="v">${escape(parcel.recipient.city)}, ${escape(parcel.recipient.country)}</td></tr>
      <tr><td class="k">Compte CARGO STAR</td><td class="v">${
        parcel.recipient.kind === 'account'
          ? escape(parcel.recipient.accountId ?? '—')
          : `Sans compte — suivi par référence ${escape(parcel.trackingCode)}`
      }</td></tr>
    </table>

    <h2>Colis</h2>
    <table class="grid">
      ${parcel.productName ? `<tr><td class="k">Produit</td><td class="v">${escape(parcel.productName)}</td></tr>` : ''}
      <tr><td class="k">Description</td><td class="v">${escape(parcel.description)}</td></tr>
      <tr><td class="k">Quantité</td><td class="v">${parcel.quantity}</td></tr>
      <tr><td class="k">Valeur déclarée</td><td class="v">${money(parcel.declaredCost)}</td></tr>
      <tr><td class="k">Mode</td><td class="v">${escape(modeLabel)}</td></tr>
      <tr><td class="k">${p.unit === 'kg' ? 'Poids' : 'Volume'}</td><td class="v">${p.measure.toLocaleString('fr-FR')} ${unitLabel}</td></tr>
      <tr><td class="k">Origine</td><td class="v">${escape(origin ? `${origin.city}, ${origin.country}` : '—')}</td></tr>
      <tr><td class="k">Destination</td><td class="v">${escape(destination ? `${destination.city}, ${destination.country}` : '—')}</td></tr>
    </table>

    <h2>Détail du montant</h2>
    <table class="amounts"><thead><tr><th>Désignation</th><th class="num">Montant</th></tr></thead><tbody>${rows.join('')}</tbody></table>

    ${payments}
    <div>${paymentStamp(parcel)}</div>

    <div class="foot">
      Facture émise le ${day(new Date().toISOString())} — barème révision n°${p.tariffRevision}, calculé le ${day(p.computedAt)}${p.computedBy ? ` par ${escape(p.computedBy)}` : ''}.<br/>
      CARGO STAR — Import &bull; Export &bull; Global Solutions. Document généré depuis l'application mobile CARGO STAR.
    </div>
  </body></html>`;
}

/* ------------------------------------------------------------------ */
/*  Étiquette à coller sur le colis                                    */
/* ------------------------------------------------------------------ */

export function labelHtml(parcel: Parcel, origin?: Agency, destination?: Agency): string {
  const svg = qrToSvg(qrPayload(parcel.reference), 190, 2);
  const unitLabel = parcel.pricing.unit === 'kg' ? 'kg' : 'CBM';
  const modeLabel = { sea: 'MARITIME', air: 'AÉRIEN', groupage: 'GROUPAGE' }[parcel.mode];

  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><style>
    @page { size: 100mm 150mm; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif; color: #000; }
    .label { width: 100mm; height: 150mm; padding: 5mm; display: flex; flex-direction: column; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid ${RED}; padding-bottom: 3mm; }
    .top h1 { margin: 0; font-size: 17px; letter-spacing: 2px; color: ${NAVY}; }
    .top .tag { margin: 1px 0 0; font-size: 7px; letter-spacing: .8px; color: #4B5563; text-transform: uppercase; }
    .mode { background: ${NAVY}; color: #fff; font-size: 9px; font-weight: 800; letter-spacing: 1px; padding: 3px 8px; border-radius: 3px; }
    .qr { text-align: center; margin: 4mm 0 2mm; }
    .ref { text-align: center; font-size: 19px; font-weight: 800; letter-spacing: 3px; color: ${NAVY}; }
    .refcap { text-align: center; font-size: 7px; letter-spacing: 1px; color: #6B7280; text-transform: uppercase; margin-top: 1mm; }
    .block { margin-top: 3mm; border-top: 1px dashed #9CA3AF; padding-top: 2.5mm; }
    .block .k { font-size: 7px; text-transform: uppercase; letter-spacing: .8px; color: #6B7280; }
    .block .v { font-size: 12px; font-weight: 700; margin-top: .5mm; }
    .row { display: flex; gap: 4mm; }
    .row > div { flex: 1; }
    .route { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 800; margin-top: 1mm; }
    .route .arrow { color: ${RED}; }
    .pay { margin-top: auto; text-align: center; border: 2.5px solid; border-radius: 4px; padding: 2mm; font-size: 13px; font-weight: 800; letter-spacing: 2px; }
    .paid { color: #15803D; border-color: #15803D; }
    .unpaid { color: ${RED}; border-color: ${RED}; }
    .partial { color: #B45309; border-color: #B45309; }
  </style></head><body><div class="label">
    <div class="top">
      <div><h1>CARGO STAR</h1><p class="tag">Import • Export • Global Solutions</p></div>
      <span class="mode">${modeLabel}</span>
    </div>

    <div class="qr">${svg}</div>
    <div class="ref">${escape(parcel.reference)}</div>
    <div class="refcap">Référence de suivi — scanner pour mettre à jour</div>

    <div class="block">
      <div class="k">Destinataire</div>
      <div class="v">${escape(parcel.recipient.name)}</div>
      <div class="v" style="font-size:11px;font-weight:600">${escape(parcel.recipient.phone)}</div>
    </div>

    <div class="block">
      <div class="k">Trajet</div>
      <div class="route">
        <span>${escape(origin?.city ?? '—')}</span>
        <span class="arrow">&#10230;</span>
        <span>${escape(destination?.city ?? parcel.recipient.city)}</span>
      </div>
    </div>

    <div class="block row">
      <div><div class="k">Quantité</div><div class="v">${parcel.quantity}</div></div>
      <div><div class="k">${parcel.pricing.unit === 'kg' ? 'Poids' : 'Volume'}</div><div class="v">${parcel.pricing.measure.toLocaleString('fr-FR')} ${unitLabel}</div></div>
      <div><div class="k">Montant</div><div class="v">${money(parcel.pricing.total)}</div></div>
    </div>

    ${parcel.productName ? `<div class="block"><div class="k">Produit</div><div class="v" style="font-size:11px">${escape(parcel.productName)}</div></div>` : ''}

    <div class="pay ${parcel.payment.status}">${
      { paid: 'PAYÉ', partial: 'PARTIEL', unpaid: 'NON PAYÉ' }[parcel.payment.status]
    }</div>
  </div></body></html>`;
}

/* ------------------------------------------------------------------ */
/*  Reçu d'expédition                                                  */
/* ------------------------------------------------------------------ */

/**
 * Le reçu que le client conserve : la preuve que son colis est parti, avec
 * de quoi le suivre.
 *
 * Il diffère de la facture, qui porte les montants : ici on répond à
 * « qu'est-ce qui part, sur quel bateau, et quand ça arrive ». Les deux
 * dates d'arrivée y figurent séparément — celle qu'annonce l'armateur et
 * celle qu'on a constatée — parce que c'est l'écart entre les deux qui fait
 * la valeur du document le jour où il y a un litige.
 */
export function receiptHtml(parcel: Parcel, origin?: Agency, destination?: Agency): string {
  const expedition = parcel as Parcel & {
    shipping?: {
      carrierName?: string | null;
      containerNumber?: string | null;
      eta?: string | null;
      arrivedAt?: string | null;
    };
  };
  const s = expedition.shipping;

  const ligne = (cle: string, valeur: string) =>
    `<tr><td class="k">${escape(cle)}</td><td class="v">${escape(valeur)}</td></tr>`;

  const qr = qrToSvg(qrPayload(parcel.reference), 3);

  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    ${brandHeader('Reçu d’expédition', parcel.reference)}

    <h2>Marchandise</h2>
    <table class="grid">
      ${ligne('Produit', parcel.productName || parcel.description)}
      ${ligne('Quantité', String(parcel.quantity))}
      ${ligne('Valeur déclarée', money(parcel.declaredCost))}
      ${ligne('Destinataire', parcel.recipient.name)}
    </table>

    <h2>Acheminement</h2>
    <table class="grid">
      ${ligne('Départ', origin ? `${origin.city}, ${origin.country}` : '—')}
      ${ligne('Destination', destination ? `${destination.city}, ${destination.country}` : '—')}
      ${ligne('Armateur', s?.carrierName || '—')}
      ${ligne('Conteneur', s?.containerNumber || '—')}
    </table>

    <h2>Arrivée</h2>
    <table class="grid">
      ${ligne('Date estimée (armateur)', s?.eta ? day(s.eta) : '—')}
      ${ligne('Date réelle constatée', s?.arrivedAt ? day(s.arrivedAt) : 'En attente')}
    </table>

    <h2>Règlement</h2>
    <table class="grid">
      ${ligne('Montant dû', money(parcel.payment.total))}
      ${ligne('Encaissé', money(parcel.payment.paidAmount))}
      ${ligne('Solde', money(parcel.payment.balance))}
    </table>
    ${paymentStamp(parcel)}

    <div style="margin-top:22px;text-align:center">${qr}
      <div style="font-size:10px;color:#6B7280;margin-top:6px;letter-spacing:1px">${escape(parcel.reference)}</div>
    </div>

    <div class="foot">
      Reçu émis le ${day(new Date().toISOString())} par CARGO STAR.
      La date d’arrivée estimée est communiquée par l’armateur et peut varier
      en cas de retard maritime ou douanier ; seule la date réelle constatée
      fait foi.
    </div>
  </body></html>`;
}

/* ------------------------------------------------------------------ */
/*  Impression et partage                                              */
/* ------------------------------------------------------------------ */

export type DocumentKind = 'invoice' | 'label' | 'receipt';

const TITRES: Record<DocumentKind, string> = {
  invoice: 'Facture',
  label: 'Étiquette',
  receipt: 'Reçu',
};

function htmlFor(kind: DocumentKind, parcel: Parcel, origin?: Agency, destination?: Agency) {
  if (kind === 'invoice') return invoiceHtml(parcel, origin, destination);
  if (kind === 'receipt') return receiptHtml(parcel, origin, destination);
  return labelHtml(parcel, origin, destination);
}

/** Génère le PDF puis ouvre la feuille de partage (enregistrer, envoyer, imprimer) */
export async function shareDocument(
  kind: DocumentKind,
  parcel: Parcel,
  origin?: Agency,
  destination?: Agency,
): Promise<void> {
  const html = htmlFor(kind, parcel, origin, destination);
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `${TITRES[kind]} ${parcel.reference}`,
      UTI: 'com.adobe.pdf',
    });
  }
}

/** Envoie directement vers l'imprimante du téléphone */
export async function printDocument(
  kind: DocumentKind,
  parcel: Parcel,
  origin?: Agency,
  destination?: Agency,
): Promise<void> {
  await Print.printAsync({ html: htmlFor(kind, parcel, origin, destination) });
}
