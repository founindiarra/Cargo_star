import type { Agency } from '@/types/agency';

/** Adresse e-mail générale de l'assistance CARGO STAR */
export const SUPPORT_EMAIL = 'support@cargostar.com';
export const CONTACT_EMAIL = 'contact@cargostar.com';
export const SUPPORT_PHONE = '+225 07 08 44 21';

export const AGENCIES: Agency[] = [
  {
    id: 'foshan',
    name: 'CARGO STAR Foshan',
    description: {
      fr: "Plateforme d'achat et de groupage de CARGO STAR dans le Guangdong. L'équipe réceptionne les marchandises directement chez les fournisseurs de Foshan, contrôle les colis, effectue le colisage et prépare les conteneurs maritimes à destination de l'Afrique de l'Ouest.",
      zh: '货之星在广东的采购与拼箱平台。团队直接在佛山供应商处收货、验货、装箱，并准备发往西非的海运集装箱。',
      en: "CARGO STAR's purchasing and consolidation hub in Guangdong. The team collects goods directly from Foshan suppliers, inspects parcels, handles packing and prepares sea containers bound for West Africa.",
    },
    country: 'Chine',
    city: 'Foshan',
    address: 'Bâtiment C, Lecong International Logistics Park, Shunde, Foshan, Guangdong 528315',
    email: 'foshan@cargostar.com',
    phone: '+86 757 8888 1204',
    contactName: 'Li Wei',
    contactRole: { fr: "Responsable d'agence", zh: '分公司经理', en: 'Agency manager' },
    role: 'origin',
    zone: { fr: 'Asie', zh: '亚洲', en: 'Asia' },
    hours: {
      fr: 'Lundi – Samedi, 08h30 – 18h30 (UTC+8)',
      zh: '周一至周六 08:30 – 18:30（UTC+8）',
      en: 'Monday – Saturday, 8:30 am – 6:30 pm (UTC+8)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
  {
    id: 'guangzhou',
    name: 'CARGO STAR Guangzhou',
    description: {
      fr: "Agence historique de CARGO STAR en Chine, spécialisée dans le textile, la chaussure et les accessoires. Elle assure le sourcing, le contrôle qualité et le groupage des petits volumes en conteneurs partagés.",
      zh: '货之星在中国的老牌分公司，专注纺织、鞋类和配饰。负责采购、质检以及小批量拼箱。',
      en: "CARGO STAR's long-standing agency in China, specialised in textiles, footwear and accessories. It handles sourcing, quality control and consolidation of small volumes into shared containers.",
    },
    country: 'Chine',
    city: 'Guangzhou',
    address: 'Bureau 1508, Zhanxi Road, Yuexiu District, Guangzhou, Guangdong 510010',
    email: 'guangzhou@cargostar.com',
    phone: '+86 20 3877 5510',
    contactName: 'Chen Hao',
    contactRole: { fr: 'Chef des opérations', zh: '运营主管', en: 'Operations lead' },
    role: 'origin',
    zone: { fr: 'Asie', zh: '亚洲', en: 'Asia' },
    hours: {
      fr: 'Lundi – Samedi, 09h00 – 18h00 (UTC+8)',
      zh: '周一至周六 09:00 – 18:00（UTC+8）',
      en: 'Monday – Saturday, 9:00 am – 6:00 pm (UTC+8)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
  {
    id: 'istanbul',
    name: 'CARGO STAR Istanbul',
    description: {
      fr: "Antenne turque de CARGO STAR, ouverte pour accompagner les commerçants ouest-africains qui s'approvisionnent à Istanbul : textile, cuir, mobilier, matériaux de construction et cosmétiques.",
      zh: '货之星土耳其分公司，服务在伊斯坦布尔采购的西非商户：纺织、皮革、家具、建材与化妆品。',
      en: "CARGO STAR's Turkish branch, opened to support West African traders sourcing in Istanbul: textiles, leather, furniture, building materials and cosmetics.",
    },
    country: 'Turquie',
    city: 'Istanbul',
    address: 'Merter Tekstil Merkezi, Keresteciler Sitesi, Güngören, 34169 Istanbul',
    email: 'istanbul@cargostar.com',
    phone: '+90 212 555 0142',
    contactName: 'Mehmet Aydın',
    contactRole: { fr: "Responsable d'agence", zh: '分公司经理', en: 'Agency manager' },
    role: 'origin',
    zone: { fr: 'Europe', zh: '欧洲', en: 'Europe' },
    hours: {
      fr: 'Lundi – Samedi, 09h00 – 19h00 (UTC+3)',
      zh: '周一至周六 09:00 – 19:00（UTC+3）',
      en: 'Monday – Saturday, 9:00 am – 7:00 pm (UTC+3)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
  {
    id: 'abidjan',
    name: "CARGO STAR Abidjan",
    description: {
      fr: "Principal point d'arrivée de CARGO STAR en Afrique de l'Ouest. L'agence gère le dédouanement au Port Autonome d'Abidjan, l'entreposage, la remise des colis aux destinataires et la redistribution vers l'intérieur du pays et les pays voisins.",
      zh: '货之星在西非的主要到港点。负责阿比让自治港清关、仓储、向收货人交付以及向内陆和邻国的再分拨。',
      en: "CARGO STAR's main arrival point in West Africa. The agency handles customs clearance at the Port of Abidjan, warehousing, handover to consignees and redistribution inland and to neighbouring countries.",
    },
    country: "Côte d'Ivoire",
    city: 'Abidjan',
    address: 'Zone Portuaire, Boulevard du Port, Treichville, Abidjan',
    email: 'abidjan@cargostar.com',
    phone: '+225 07 08 44 21',
    contactName: 'Kouassi N’Guessan',
    contactRole: { fr: "Directeur d'agence", zh: '分公司总监', en: 'Agency director' },
    role: 'destination',
    zone: { fr: 'Afrique de l’Ouest', zh: '西非', en: 'West Africa' },
    hours: {
      fr: 'Lundi – Samedi, 08h00 – 18h00 (UTC+0)',
      zh: '周一至周六 08:00 – 18:00（UTC+0）',
      en: 'Monday – Saturday, 8:00 am – 6:00 pm (UTC+0)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
  {
    id: 'bamako',
    name: 'CARGO STAR Bamako',
    description: {
      fr: "Agence malienne de CARGO STAR. Les colis arrivés à Abidjan sont acheminés par voie terrestre jusqu'à Bamako, où ils sont contrôlés puis remis aux destinataires. L'agence assure également le suivi des formalités douanières maliennes.",
      zh: '货之星马里分公司。抵达阿比让的货物经陆路运至巴马科，验货后交付收货人，并负责马里海关手续跟进。',
      en: "CARGO STAR's Malian agency. Parcels arriving in Abidjan are trucked to Bamako, checked and handed over to consignees. The agency also follows up Malian customs formalities.",
    },
    country: 'Mali',
    city: 'Bamako',
    address: 'Rue 224, Quartier Hippodrome, Commune II, Bamako',
    email: 'bamako@cargostar.com',
    phone: '+223 76 55 12 08',
    contactName: 'Amadou Traoré',
    contactRole: { fr: "Responsable d'agence", zh: '分公司经理', en: 'Agency manager' },
    role: 'destination',
    zone: { fr: 'Afrique de l’Ouest', zh: '西非', en: 'West Africa' },
    hours: {
      fr: 'Lundi – Samedi, 08h00 – 17h30 (UTC+0)',
      zh: '周一至周六 08:00 – 17:30（UTC+0）',
      en: 'Monday – Saturday, 8:00 am – 5:30 pm (UTC+0)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
  {
    id: 'dakar',
    name: 'CARGO STAR Dakar',
    description: {
      fr: "Agence sénégalaise de CARGO STAR, desservie directement depuis la Chine et la Turquie. Elle prend en charge le dédouanement au Port de Dakar, l'entreposage et la remise des colis dans la région de Dakar et à l'intérieur du Sénégal.",
      zh: '货之星塞内加尔分公司，由中国和土耳其直航服务。负责达喀尔港清关、仓储以及达喀尔地区及塞内加尔内陆的交付。',
      en: "CARGO STAR's Senegalese agency, served directly from China and Turkey. It handles customs clearance at the Port of Dakar, warehousing and parcel handover across the Dakar region and inland Senegal.",
    },
    country: 'Sénégal',
    city: 'Dakar',
    address: 'Km 4, Boulevard du Centenaire de la Commune de Dakar, Dakar',
    email: 'dakar@cargostar.com',
    phone: '+221 77 412 60 33',
    contactName: 'Fatou Ndiaye',
    contactRole: { fr: "Responsable d'agence", zh: '分公司经理', en: 'Agency manager' },
    role: 'destination',
    zone: { fr: 'Afrique de l’Ouest', zh: '西非', en: 'West Africa' },
    hours: {
      fr: 'Lundi – Samedi, 08h00 – 18h00 (UTC+0)',
      zh: '周一至周六 08:00 – 18:00（UTC+0）',
      en: 'Monday – Saturday, 8:00 am – 6:00 pm (UTC+0)',
    },
    modes: ['sea', 'groupage', 'air'],
  },
];

export function agencyById(id: string | undefined): Agency | undefined {
  return id ? AGENCIES.find((a) => a.id === id) : undefined;
}

export const ORIGIN_AGENCIES = AGENCIES.filter((a) => a.role !== 'destination');
export const DESTINATION_AGENCIES = AGENCIES.filter((a) => a.role !== 'origin');
