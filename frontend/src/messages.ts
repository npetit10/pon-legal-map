// Every piece of interface text, in English, Haitian Creole and French.
// Text from the data (organization and county names, addresses) is not translated.

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'ht', label: 'Kreyòl' },
  { code: 'fr', label: 'Français' },
] as const

export type Lang = (typeof LANGS)[number]['code']

const en = {
  subtitle: 'Haitian Legal Services Access Map',
  tagline:
    'Where recognized immigration legal help is scarcest for communities of Haitian ancestry, by county.',
  language: 'Language',
  dataAsOf: (date: string, period: string) => `DOJ roster updated ${date} · Census ACS ${period}`,
  showOffices: 'Show offices on the map',
  measure: 'Count organizations',
  inCounty: 'In the county',
  nearby: 'Within 50 miles',

  notice:
    'This map is not legal advice. Before you hire anyone, check that they are on the official DOJ roster or are a licensed attorney. Notarios and immigration consultants cannot represent you.',
  officialRoster: 'Official DOJ roster',
  proBono: 'Free legal service providers (EOIR)',
  scams: 'Avoid immigration scams (USCIS)',

  leastServed: 'Least-served counties',
  rankedNote: (min: string, nearby: boolean) =>
    `Counties with at least ${min} people of Haitian ancestry, fewest organizations per person first${
      nearby ? ', counting those within 50 miles' : ''
    }. Select one to see its offices.`,
  listError: 'Could not load the list:',
  loading: 'Loading...',
  loadingMap: 'Loading map...',
  people: (n: string) => `${n} people`,
  orgCount: (n: number, s: string) =>
    n === 0 ? 'no organizations' : n === 1 ? '1 organization' : `${s} organizations`,
  orgCountNearby: (n: number, s: string) =>
    n === 0 ? 'no organizations within 50 mi' : n === 1 ? '1 organization within 50 mi' : `${s} organizations within 50 mi`,

  back: '← All counties',
  countyError: 'Could not load this county:',
  statAncestry: 'People of Haitian ancestry',
  statBorn: 'Born in Haiti',
  statOrgs: 'Recognized organizations',
  statPer10k: 'Per 10,000 people',
  statNearby: 'Within 50 miles',
  statNearbyPer10k: 'Within 50 miles, per 10,000',
  notRated: (min: string) =>
    `Fewer than ${min} people of Haitian ancestry live here, so this county is not rated on the map.`,
  officesHere: 'Offices in this county',
  noOffices: 'No organization with a current DOJ recognition lists an office here.',
  nearbyHeading: 'Closest offices nearby',
  nearbyNote: 'Outside the county, within 50 miles of it. Distances are in a straight line from the county line.',
  noNearby: 'No office of a recognized organization is within 50 miles.',
  milesAway: (miles: string) => `${miles} mi away`,
  renewalPending: 'Renewal pending',
  approximate: 'Approximate location',
  mainOffice: 'Main office',
  extensionOffice: (city: string) => `Extension office (${city})`,

  legend: 'Legend',
  legendTitle: (nearby: boolean) =>
    `Recognized organizations per 10,000 people of Haitian ancestry${nearby ? ', within 50 miles' : ''}`,
  classes: ['None', 'Under 2', '2 to 5', '5 to 15', '15 to 40', '40 or more'],
  legendNotRated: (min: string) => `Under ${min} people (not rated)`,
  office: 'Office',

  tipFewer: (min: string) => `Fewer than ${min} people of Haitian ancestry`,
  tipPeople: (n: string) => `${n} people of Haitian ancestry`,
  tipOrgs: (n: number, s: string) =>
    n === 0
      ? 'No recognized organization'
      : n === 1
        ? '1 recognized organization'
        : `${s} recognized organizations`,
  tipNearby: (s: string) => `${s} within 50 miles`,

  aboutTitle: 'How this map works',
  about: (min: string, period: string, date: string | null) => [
    [
      'What is counted.',
      'Organizations recognized by the U.S. Department of Justice (EOIR Recognition and Accreditation program) whose recognition has not expired or is pending renewal, placed in the county of each of their offices. Each organization is counted once per county.',
    ],
    [
      'Within 50 miles.',
      'The second count adds every organization with an office within 50 miles of any part of the county, measured in a straight line. Help just across a county line is real help, but 50 miles can still be a long trip without a car.',
    ],
    [
      'What is not.',
      'Private attorneys, pro bono programs and organizations outside the program are not counted. Some offices could only be placed by ZIP code or city and are marked approximate.',
    ],
    [
      'Population.',
      `People reporting Haitian ancestry in the Census Bureau's ${period} American Community Survey, which includes U.S.-born descendants. Estimates for small counties are imprecise, so counties under ${min} people are not rated.`,
    ],
    [
      'Data.',
      `${date ? `The DOJ roster was last updated ${date}. ` : ''}Recognitions expire, so always confirm an organization on the official roster before you contact it.`,
    ],
    [
      '',
      "This map lists organizations only. It is not legal advice, and it says nothing about any individual's situation.",
    ],
  ],
}

export type Messages = typeof en

const ht: Messages = {
  subtitle: 'Kat aksè a sèvis legal pou kominote ayisyen',
  tagline: 'Kote èd legal imigrasyon ki rekonèt yo pi ra pou kominote ki gen orijin ayisyen, konte pa konte.',
  language: 'Lang',
  dataAsOf: (date, period) => `Lis DOJ a mete ajou ${date} · Resansman ACS ${period}`,
  showOffices: 'Montre biwo yo sou kat la',
  measure: 'Konte òganizasyon',
  inCounty: 'Nan konte a',
  nearby: 'Nan 50 mil',

  notice:
    'Kat sa a se pa konsèy legal. Anvan ou anplwaye yon moun, verifye si li sou lis ofisyèl DOJ a oswa si li se yon avoka ki gen lisans. Notè ("notario") ak konsiltan imigrasyon pa gen dwa reprezante w.',
  officialRoster: 'Lis ofisyèl DOJ a',
  proBono: 'Founisè sèvis legal gratis (EOIR)',
  scams: 'Evite fwod imigrasyon (USCIS)',

  leastServed: 'Konte ki gen mwens sèvis',
  rankedNote: (min, nearby) =>
    `Konte ki gen omwen ${min} moun ki gen orijin ayisyen, sa ki gen mwens òganizasyon pou chak moun an premye${
      nearby ? ', ak òganizasyon ki nan 50 mil yo konte ladan' : ''
    }. Chwazi youn pou w wè biwo li yo.`,
  listError: 'Nou pa t ka chaje lis la:',
  loading: 'Ap chaje...',
  loadingMap: 'Kat la ap chaje...',
  people: (n) => `${n} moun`,
  orgCount: (n, s) => (n === 0 ? 'okenn òganizasyon' : `${s} òganizasyon`),
  orgCountNearby: (n, s) => (n === 0 ? 'okenn òganizasyon nan 50 mil' : `${s} òganizasyon nan 50 mil`),

  back: '← Tout konte yo',
  countyError: 'Nou pa t ka chaje konte sa a:',
  statAncestry: 'Moun ki gen orijin ayisyen',
  statBorn: 'Moun ki fèt Ayiti',
  statOrgs: 'Òganizasyon ki rekonèt',
  statPer10k: 'Pou chak 10 000 moun',
  statNearby: 'Nan 50 mil',
  statNearbyPer10k: 'Nan 50 mil, pou chak 10 000',
  notRated: (min) =>
    `Mwens pase ${min} moun ki gen orijin ayisyen ap viv isit, se sa k fè konte sa a pa evalye sou kat la.`,
  officesHere: 'Biwo nan konte sa a',
  noOffices: 'Pa gen okenn òganizasyon ki gen yon rekonesans DOJ ki valab ki gen biwo isit.',
  nearbyHeading: 'Biwo ki pi pre yo',
  nearbyNote: 'Andeyò konte a, nan 50 mil de li. Distans yo mezire an liy dwat depi limit konte a.',
  noNearby: 'Pa gen okenn biwo yon òganizasyon ki rekonèt nan 50 mil.',
  milesAway: (miles) => `${miles} mil`,
  renewalPending: 'Renouvèlman ap tann',
  approximate: 'Kote a pa egzak',
  mainOffice: 'Biwo prensipal',
  extensionOffice: (city) => `Biwo anèks (${city})`,

  legend: 'Lejann',
  legendTitle: (nearby) =>
    `Òganizasyon ki rekonèt pou chak 10 000 moun ki gen orijin ayisyen${nearby ? ', nan 50 mil' : ''}`,
  classes: ['Okenn', 'Mwens pase 2', '2 a 5', '5 a 15', '15 a 40', '40 oswa plis'],
  legendNotRated: (min) => `Mwens pase ${min} moun (pa evalye)`,
  office: 'Biwo',

  tipFewer: (min) => `Mwens pase ${min} moun ki gen orijin ayisyen`,
  tipPeople: (n) => `${n} moun ki gen orijin ayisyen`,
  tipOrgs: (n, s) => (n === 0 ? 'Okenn òganizasyon ki rekonèt' : `${s} òganizasyon ki rekonèt`),
  tipNearby: (s) => `${s} nan 50 mil`,

  aboutTitle: 'Kijan kat sa a mache',
  about: (min, period, date) => [
    [
      'Sa nou konte.',
      'Òganizasyon Depatman Jistis Etazini rekonèt (pwogram Rekonesans ak Akreditasyon EOIR a), ki gen yon rekonesans ki poko ekspire oswa k ap tann renouvèlman. Nou mete yo nan konte kote chak biwo yo ye. Nou konte chak òganizasyon yon sèl fwa nan chak konte.',
    ],
    [
      'Nan 50 mil.',
      'Dezyèm fason pou konte a ajoute tout òganizasyon ki gen yon biwo nan 50 mil de nenpòt pati nan konte a, mezire an liy dwat. Èd ki jis lòt bò limit konte a se vrè èd, men 50 mil ka toujou yon vwayaj long si w pa gen machin.',
    ],
    [
      'Sa nou pa konte.',
      'Nou pa konte avoka prive, pwogram pro bono, ni òganizasyon ki pa nan pwogram nan. Gen kèk biwo nou te ka plase sèlman pa kòd postal oswa pa vil, e yo make "kote a pa egzak".',
    ],
    [
      'Popilasyon.',
      `Moun ki di yo gen orijin ayisyen nan Ankèt Kominote Ameriken (ACS) ${period} Biwo Resansman an, ki gen ladan desandan ki fèt Ozetazini. Estimasyon pou ti konte yo pa presi, se sa k fè nou pa evalye konte ki gen mwens pase ${min} moun.`,
    ],
    [
      'Done.',
      `${date ? `Dènye fwa yo te mete lis DOJ a ajou se ${date}. ` : ''}Rekonesans yo ekspire, kidonk toujou verifye yon òganizasyon sou lis ofisyèl la anvan w kontakte l.`,
    ],
    ['', 'Kat sa a bay lis òganizasyon sèlman. Li pa konsèy legal, e li pa di anyen sou sitiyasyon okenn moun.'],
  ],
}

const fr: Messages = {
  subtitle: "Carte d'accès aux services juridiques pour les communautés haïtiennes",
  tagline:
    "Là où l'aide juridique reconnue en immigration est la plus rare pour les communautés d'origine haïtienne, comté par comté.",
  language: 'Langue',
  dataAsOf: (date, period) => `Liste du DOJ mise à jour le ${date} · Recensement ACS ${period}`,
  showOffices: 'Afficher les bureaux sur la carte',
  measure: 'Compter les organisations',
  inCounty: 'Dans le comté',
  nearby: 'À moins de 50 miles',

  notice:
    "Cette carte n'est pas un avis juridique. Avant d'engager quelqu'un, vérifiez qu'il figure sur la liste officielle du DOJ ou qu'il est avocat agréé. Les « notarios » et les consultants en immigration ne peuvent pas vous représenter.",
  officialRoster: 'Liste officielle du DOJ',
  proBono: 'Services juridiques gratuits (EOIR)',
  scams: 'Éviter les arnaques en immigration (USCIS)',

  leastServed: 'Comtés les moins bien desservis',
  rankedNote: (min, nearby) =>
    `Comtés comptant au moins ${min} personnes d'origine haïtienne, en commençant par ceux qui ont le moins d'organisations par personne${
      nearby ? ', en comptant celles à moins de 50 miles' : ''
    }. Choisissez un comté pour voir ses bureaux.`,
  listError: 'Impossible de charger la liste :',
  loading: 'Chargement...',
  loadingMap: 'Chargement de la carte...',
  people: (n) => `${n} personnes`,
  orgCount: (n, s) =>
    n === 0 ? 'aucune organisation' : n === 1 ? '1 organisation' : `${s} organisations`,
  orgCountNearby: (n, s) =>
    n === 0
      ? 'aucune organisation à moins de 50 mi'
      : n === 1
        ? '1 organisation à moins de 50 mi'
        : `${s} organisations à moins de 50 mi`,

  back: '← Tous les comtés',
  countyError: 'Impossible de charger ce comté :',
  statAncestry: "Personnes d'origine haïtienne",
  statBorn: 'Nées en Haïti',
  statOrgs: 'Organisations reconnues',
  statPer10k: 'Pour 10 000 personnes',
  statNearby: 'À moins de 50 miles',
  statNearbyPer10k: 'À moins de 50 miles, pour 10 000',
  notRated: (min) =>
    `Moins de ${min} personnes d'origine haïtienne vivent ici ; ce comté n'est donc pas évalué sur la carte.`,
  officesHere: 'Bureaux dans ce comté',
  noOffices: "Aucune organisation disposant d'une reconnaissance valide du DOJ n'a de bureau ici.",
  nearbyHeading: 'Bureaux les plus proches',
  nearbyNote: "Hors du comté, à moins de 50 miles. Distances à vol d'oiseau depuis la limite du comté.",
  noNearby: "Aucun bureau d'une organisation reconnue à moins de 50 miles.",
  milesAway: (miles) => `à ${miles} mi`,
  renewalPending: 'Renouvellement en attente',
  approximate: 'Emplacement approximatif',
  mainOffice: 'Bureau principal',
  extensionOffice: (city) => `Bureau annexe (${city})`,

  legend: 'Légende',
  legendTitle: (nearby) =>
    `Organisations reconnues pour 10 000 personnes d'origine haïtienne${nearby ? ', à moins de 50 miles' : ''}`,
  classes: ['Aucune', 'Moins de 2', '2 à 5', '5 à 15', '15 à 40', '40 ou plus'],
  legendNotRated: (min) => `Moins de ${min} personnes (non évalué)`,
  office: 'Bureau',

  tipFewer: (min) => `Moins de ${min} personnes d'origine haïtienne`,
  tipPeople: (n) => `${n} personnes d'origine haïtienne`,
  tipOrgs: (n, s) =>
    n === 0
      ? 'Aucune organisation reconnue'
      : n === 1
        ? '1 organisation reconnue'
        : `${s} organisations reconnues`,
  tipNearby: (s) => `${s} à moins de 50 miles`,

  aboutTitle: 'Comment fonctionne cette carte',
  about: (min, period, date) => [
    [
      'Ce qui est compté.',
      "Les organisations reconnues par le département de la Justice des États-Unis (programme de reconnaissance et d'accréditation de l'EOIR) dont la reconnaissance n'a pas expiré ou est en cours de renouvellement, placées dans le comté de chacun de leurs bureaux. Chaque organisation est comptée une fois par comté.",
    ],
    [
      'À moins de 50 miles.',
      "Le second décompte ajoute toutes les organisations ayant un bureau à moins de 50 miles (80 km) d'une partie du comté, à vol d'oiseau. L'aide située juste de l'autre côté de la limite du comté est une aide réelle, mais 50 miles peuvent rester un long trajet sans voiture.",
    ],
    [
      "Ce qui ne l'est pas.",
      "Les avocats privés, les programmes pro bono et les organisations hors du programme ne sont pas comptés. Certains bureaux n'ont pu être placés que par code postal ou par ville et sont marqués comme approximatifs.",
    ],
    [
      'Population.',
      `Personnes déclarant une ascendance haïtienne dans l'American Community Survey ${period} du Bureau du recensement, y compris les descendants nés aux États-Unis. Les estimations pour les petits comtés sont imprécises ; les comtés de moins de ${min} personnes ne sont donc pas évalués.`,
    ],
    [
      'Données.',
      `${date ? `La liste du DOJ a été mise à jour le ${date}. ` : ''}Les reconnaissances expirent : vérifiez toujours une organisation sur la liste officielle avant de la contacter.`,
    ],
    [
      '',
      "Cette carte ne répertorie que des organisations. Ce n'est pas un avis juridique, et elle ne dit rien de la situation d'une personne.",
    ],
  ],
}

export const MESSAGES: Record<Lang, Messages> = { en, ht, fr }

/** The roster's office type in the reader's language: "Principal Office", "Miami Extension Office". */
export function officeType(raw: string | null, t: Messages) {
  if (!raw) return ''
  if (raw === 'Principal Office') return t.mainOffice
  const extension = raw.match(/^(.*\S)\s+Extension Office$/)
  return extension ? t.extensionOffice(extension[1]) : raw
}
