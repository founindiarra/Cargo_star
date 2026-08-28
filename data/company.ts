import type { Localized } from '@/types/parcel';

/**
 * Contenu institutionnel CARGO STAR affiché dans la page « À propos ».
 * Rédigé pour présenter réellement l'entreprise et son activité logistique.
 */

export const COMPANY = {
  legalName: 'CARGO STAR — Import • Export • Global Solutions',
  founded: 2016,
  headquarters: 'Abidjan, Côte d’Ivoire',
  website: 'www.cargostar.com',
  email: 'contact@cargostar.com',
  phone: '+225 07 08 44 21',
};

export const INTRO: Localized = {
  fr: "CARGO STAR est une société de logistique internationale spécialisée dans l'acheminement de marchandises entre l'Asie, la Turquie et l'Afrique de l'Ouest. Depuis nos agences de Foshan, Guangzhou et Istanbul, nous prenons en charge les achats de nos clients, les regroupons, les expédions par voie maritime ou aérienne, puis les remettons en main propre à Abidjan, Bamako et Dakar.",
  zh: '货之星（CARGO STAR）是一家专注于亚洲、土耳其与西非之间货物运输的国际物流公司。我们在佛山、广州和伊斯坦布尔设有分公司，负责代收客户采购的货物、集中拼箱、海运或空运发出，并在阿比让、巴马科和达喀尔亲手交付。',
  en: 'CARGO STAR is an international logistics company specialising in moving goods between Asia, Turkey and West Africa. From our agencies in Foshan, Guangzhou and Istanbul we collect our clients’ purchases, consolidate them, ship them by sea or air, and hand them over in person in Abidjan, Bamako and Dakar.',
};

export const MISSION: Localized = {
  fr: "Rendre l'importation accessible et prévisible pour les commerçants ouest-africains. Beaucoup d'entre eux achètent en Chine ou en Turquie sans jamais savoir où se trouve leur marchandise ni combien ils devront réellement payer. Notre mission est de supprimer cette incertitude : un prix calculé selon une règle claire, une référence unique par colis, et un statut consultable à tout moment depuis un téléphone.",
  zh: '让西非商户的进口变得可及且可预期。许多商户在中国或土耳其采购，却始终不知道货物在哪里、最终要付多少钱。我们的使命是消除这种不确定：按明确规则计算价格、每件货物一个唯一编号、随时用手机查看状态。',
  en: 'To make importing accessible and predictable for West African traders. Many of them buy in China or Turkey without ever knowing where their goods are or what they will actually pay. Our mission is to remove that uncertainty: a price computed by a clear rule, a unique reference per parcel, and a status they can check from a phone at any time.',
};

export const VISION: Localized = {
  fr: "Devenir l'opérateur de référence du corridor Asie–Afrique de l'Ouest en combinant la fiabilité d'un réseau d'agences physiques et la transparence d'un suivi numérique. Nous voulons qu'un commerçant de Bamako ou de Dakar dispose du même niveau d'information sur son conteneur qu'un importateur européen.",
  zh: '成为亚洲—西非走廊的标杆运营商，将实体分公司网络的可靠性与数字化追踪的透明度结合起来。我们希望巴马科或达喀尔的商户，能像欧洲进口商一样掌握自己集装箱的全部信息。',
  en: 'To become the reference operator on the Asia–West Africa corridor by combining the reliability of a physical agency network with the transparency of digital tracking. We want a trader in Bamako or Dakar to have the same level of information about their container as a European importer.',
};

export interface ServiceItem {
  icon: string;
  title: Localized;
  body: Localized;
}

export const SERVICES: ServiceItem[] = [
  {
    icon: 'boat-outline',
    title: { fr: 'Fret maritime', zh: '海运', en: 'Sea freight' },
    body: {
      fr: "Conteneurs complets et conteneurs partagés au départ des ports de Yantian, Ningbo et Istanbul vers Abidjan et Dakar. Facturation au volume (CBM), délai indicatif de 40 à 55 jours porte à porte.",
      zh: '整柜与拼箱服务，从盐田港、宁波港和伊斯坦布尔发往阿比让和达喀尔。按体积（CBM）计费，门到门参考时效 40 至 55 天。',
      en: 'Full and shared containers from the ports of Yantian, Ningbo and Istanbul to Abidjan and Dakar. Billed by volume (CBM), indicative door-to-door lead time of 40 to 55 days.',
    },
  },
  {
    icon: 'airplane-outline',
    title: { fr: 'Fret aérien', zh: '空运', en: 'Air freight' },
    body: {
      fr: "Pour les marchandises urgentes, de forte valeur ou de faible volume : électronique, cosmétiques, pièces détachées. Facturation au kilogramme, délai indicatif de 5 à 10 jours.",
      zh: '适用于紧急、高价值或小体积货物：电子产品、化妆品、零配件。按公斤计费，参考时效 5 至 10 天。',
      en: 'For urgent, high-value or low-volume goods: electronics, cosmetics, spare parts. Billed by the kilogram, indicative lead time of 5 to 10 days.',
    },
  },
  {
    icon: 'albums-outline',
    title: { fr: 'Groupage', zh: '拼箱集运', en: 'Groupage' },
    body: {
      fr: "Nous regroupons les achats de plusieurs clients dans un même conteneur. C'est la solution la plus économique pour les petits volumes : chaque colis conserve sa propre référence et son propre suivi.",
      zh: '将多位客户的采购集中于同一集装箱。这是小批量最经济的方案：每件货物保留各自的编号与追踪。',
      en: 'We consolidate several clients’ purchases into a single container. It is the most economical option for small volumes: each parcel keeps its own reference and its own tracking.',
    },
  },
  {
    icon: 'cube-outline',
    title: { fr: 'Réception et préparation', zh: '收货与备货', en: 'Receiving and preparation' },
    body: {
      fr: "Nos équipes réceptionnent la marchandise directement chez le fournisseur, vérifient les quantités, photographient les colis et procèdent au reconditionnement lorsque l'emballage d'origine ne résiste pas au transport.",
      zh: '我们的团队直接到供应商处收货，核对数量、拍照存档，并在原包装不足以承受运输时重新包装。',
      en: 'Our teams collect goods directly from the supplier, check quantities, photograph parcels and repack when the original packaging will not survive transit.',
    },
  },
  {
    icon: 'shield-checkmark-outline',
    title: { fr: 'Dédouanement', zh: '清关', en: 'Customs clearance' },
    body: {
      fr: "Nous prenons en charge les formalités douanières à l'arrivée au Port Autonome d'Abidjan et au Port de Dakar, ainsi que le transit terrestre vers le Mali.",
      zh: '我们负责阿比让自治港与达喀尔港的到港清关手续，以及至马里的陆路转运。',
      en: 'We handle customs formalities on arrival at the Port of Abidjan and the Port of Dakar, as well as inland transit to Mali.',
    },
  },
  {
    icon: 'home-outline',
    title: { fr: 'Retrait et livraison', zh: '提货与派送', en: 'Collection and delivery' },
    body: {
      fr: "Le destinataire est prévenu dès l'arrivée et retire son colis en agence sur présentation de sa référence. Une livraison à l'adresse est possible dans les zones urbaines d'Abidjan, Bamako et Dakar.",
      zh: '货物到达后即通知收货人，凭编号到分公司提货。阿比让、巴马科和达喀尔市区可安排送货上门。',
      en: 'The consignee is notified on arrival and collects the parcel at the agency on presentation of their reference. Door delivery is available in the urban areas of Abidjan, Bamako and Dakar.',
    },
  },
];

export interface ProcessStep {
  step: number;
  title: Localized;
  body: Localized;
}

export const PROCESS: ProcessStep[] = [
  {
    step: 1,
    title: { fr: 'Préparation', zh: '备货', en: 'Preparation' },
    body: {
      fr: "Étape facultative. Lorsque le client nous confie l'achat ou le reconditionnement, l'agence d'origine prépare le colis, le photographie et l'enregistre. Si le client livre lui-même sa marchandise déjà prête, le suivi commence directement à la réception.",
      zh: '可选步骤。当客户委托我们代购或重新包装时，始发分公司完成备货、拍照并登记。若客户自行送来已包装好的货物，追踪将直接从收货开始。',
      en: 'Optional step. When the client entrusts us with purchasing or repacking, the origin agency prepares the parcel, photographs it and registers it. If the client delivers ready-packed goods themselves, tracking starts directly at reception.',
    },
  },
  {
    step: 2,
    title: { fr: 'Réception', zh: '收货', en: 'Reception' },
    body: {
      fr: "Le colis est pris en charge dans notre entrepôt ou en agence. Il reçoit sa référence définitive, son étiquette avec QR Code, et son envoi est programmé sur le prochain départ disponible.",
      zh: '货物在我们的仓库或分公司入库，获得最终编号和带二维码的标签，并被安排到下一班次发出。',
      en: 'The parcel is taken in at our warehouse or agency. It receives its final reference, its QR-coded label, and its shipment is scheduled on the next available departure.',
    },
  },
  {
    step: 3,
    title: { fr: 'Départ', zh: '发出', en: 'Departure' },
    body: {
      fr: "Le conteneur ou le vol quitte la Chine ou la Turquie. La date d'expédition est enregistrée et le départ confirmé : le client reçoit une notification et peut suivre l'avancement.",
      zh: '集装箱或航班从中国或土耳其发出。系统登记发运日期并确认离港，客户收到通知并可跟踪进度。',
      en: 'The container or flight leaves China or Turkey. The shipping date is recorded and departure confirmed: the client receives a notification and can follow progress.',
    },
  },
  {
    step: 4,
    title: { fr: 'Arrivée', zh: '到达', en: 'Arrival' },
    body: {
      fr: "Le colis arrive dans la ville de destination — Abidjan, Bamako ou Dakar. La date d'arrivée est enregistrée, le dédouanement effectué, et le destinataire est prévenu qu'il peut venir retirer sa marchandise.",
      zh: '货物抵达目的地城市——阿比让、巴马科或达喀尔。登记到达日期、完成清关，并通知收货人前来提货。',
      en: 'The parcel arrives in the destination city — Abidjan, Bamako or Dakar. The arrival date is recorded, customs cleared, and the consignee is notified that the goods are ready.',
    },
  },
  {
    step: 5,
    title: { fr: 'Retrait', zh: '提货', en: 'Collection' },
    body: {
      fr: "Le colis est effectivement remis au destinataire, qui présente sa référence de suivi. L'agent scanne le QR Code de l'étiquette et valide le retrait : le dossier est clos et l'historique complet reste consultable.",
      zh: '货物实际交付收货人，收货人出示追踪编号。业务员扫描标签二维码确认提货，订单关闭，完整历史仍可查询。',
      en: 'The parcel is handed over to the consignee, who presents their tracking reference. The agent scans the label’s QR code and validates collection: the file is closed and the full history remains available.',
    },
  },
];

export interface Commitment {
  icon: string;
  title: Localized;
  body: Localized;
}

export const COMMITMENTS: Commitment[] = [
  {
    icon: 'calculator-outline',
    title: { fr: 'Un prix explicable', zh: '价格可解释', en: 'An explainable price' },
    body: {
      fr: "Le montant est calculé au CBM en maritime et au kilogramme en aérien, à partir d'un barème connu. Chaque facture détaille le tarif appliqué, les frais de dossier, la remise éventuelle et tout ajustement manuel.",
      zh: '海运按 CBM、空运按公斤，依据公开的价目表计算。每张发票均列明适用单价、手续费、折扣及任何人工调整。',
      en: 'The amount is computed per CBM for sea and per kilogram for air, from a published rate card. Every invoice details the applied rate, handling fee, any discount and any manual adjustment.',
    },
  },
  {
    icon: 'qr-code-outline',
    title: { fr: 'Une référence unique', zh: '唯一编号', en: 'A unique reference' },
    body: {
      fr: "Chaque colis reçoit une référence et un QR Code qui lui appartiennent. Le destinataire n'a pas besoin d'un compte pour suivre sa marchandise : la référence suffit.",
      zh: '每件货物拥有专属编号和二维码。收货人无需账户即可查询：凭编号即可。',
      en: 'Every parcel gets a reference and a QR code of its own. The consignee needs no account to follow their goods: the reference is enough.',
    },
  },
  {
    icon: 'time-outline',
    title: { fr: 'Un historique complet', zh: '完整历史', en: 'A complete history' },
    body: {
      fr: "Chaque changement de statut est horodaté, attribué à une agence et à un agent, puis conservé. Le client voit exactement quelles étapes ont été franchies et quand.",
      zh: '每次状态变更都记录时间、分公司与经办人并长期保存。客户可清楚看到已完成的步骤及其时间。',
      en: 'Every status change is timestamped, attributed to an agency and an agent, and kept. The client sees exactly which steps have been completed and when.',
    },
  },
  {
    icon: 'card-outline',
    title: { fr: 'Un paiement sans ambiguïté', zh: '付款清晰', en: 'Unambiguous payment' },
    body: {
      fr: "Chaque colis affiche clairement s'il est payé, partiellement payé ou non payé, avec le montant réglé et le reste à payer. La même information est visible côté client et côté agence.",
      zh: '每件货物清楚显示已付、部分付款或未付，并列明已付金额与余额。客户端与分公司端信息一致。',
      en: 'Each parcel clearly shows whether it is paid, partly paid or unpaid, with the amount settled and the balance due. The same information is visible to client and agency alike.',
    },
  },
];

export interface Corridor {
  from: string;
  to: string[];
  modes: ('sea' | 'air' | 'groupage')[];
}

export const CORRIDORS: Corridor[] = [
  { from: 'Foshan', to: ['Abidjan', 'Bamako', 'Dakar'], modes: ['sea', 'groupage', 'air'] },
  { from: 'Guangzhou', to: ['Abidjan', 'Bamako', 'Dakar'], modes: ['sea', 'groupage', 'air'] },
  { from: 'Istanbul', to: ['Dakar', 'Abidjan'], modes: ['sea', 'groupage', 'air'] },
];

export const KEY_FIGURES: { value: string; label: Localized }[] = [
  { value: '6', label: { fr: 'Agences', zh: '分公司', en: 'Agencies' } },
  { value: '3', label: { fr: 'Pays de départ', zh: '始发国', en: 'Origin countries' } },
  { value: '3', label: { fr: 'Pays de destination', zh: '目的国', en: 'Destination countries' } },
  { value: '2016', label: { fr: 'Depuis', zh: '成立于', en: 'Since' } },
];
