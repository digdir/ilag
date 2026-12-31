// Test data for `pnpm db:seed`. Units and people come as the files from
// Ansattmottak, in seed-files/, and go through the import
// (docs/integrations/unit-import.md, people-import.md). enheter.csv is
// Ansattmottak's first example org file, in the current format; personer.csv
// is made up, with email addresses at example.com so nobody can mistake a
// test person for a real one. What isn't in the files is here. Each record
// has a key the seed finds it by: the location's code, the role's and the
// team's name.

// The people file's 0001BTRTL refers to these codes.
export const locations = [
  { code: 'LEIK', name: 'Leikanger', latitude: 61.1833, longitude: 6.85 },
  { code: 'OSLO', name: 'Oslo', latitude: 59.9127, longitude: 10.7461 },
  { code: 'BRØN', name: 'Brønnøysund', latitude: 65.474, longitude: 12.211 },
]

// Unit leaders, which administrators set in ilag: the unit's SapKode and
// the leader's employee number.
export const leaders = [
  { unit: '10008925', person: '1001' }, // Digitaliseringsdirektoratet
  { unit: '10002031', person: '1002' }, // Fellesløsninger
  { unit: '10008675', person: '1003' }, // Digital strategi og samordning
  { unit: '10003276', person: '1004' }, // Utvikling (FUT)
  { unit: '10006700', person: '1005' }, // Strategi og forretningsutvikling (FSF)
  { unit: '10009528', person: '1006' }, // DSS1 (DS1)
  { unit: '10014302', person: '1007' }, // Backend (FBA)
  { unit: '10014301', person: '1008' }, // Arkitektur og produktutvikling (FAP)
]

// Unit descriptions, which administrators set in ilag: the unit's SapKode
// and a few sentences on what it does. Made up, like the prototype's.
export const unitDescriptions = [
  {
    unit: '10008925', // Digitaliseringsdirektoratet
    description:
      'Digitaliseringsdirektoratet er regjeringens fagorgan for digitalisering og samordning av offentlig sektor.',
  },
  {
    unit: '10002031', // Fellesløsninger
    description:
      'Utvikler, drifter og forvalter de nasjonale fellesløsningene som offentlige virksomheter bruker for å levere digitale tjenester.',
  },
  {
    unit: '10003276', // Utvikling (FUT)
    description: 'Utvikler og videreutvikler fellesløsningene, fra arkitektur til drift.',
  },
  {
    unit: '10014302', // Backend (FBA)
    description: 'Lager og vedlikeholder tjenestene bak fellesløsningene.',
  },
]

// Units that advise all of Digdir (LO-06), which administrators set in ilag:
// the units' SapKode. Like the prototype's Brukeropplevelse og design and
// Marked og utbredelse.
export const advisesAllOfDigdir = [
  '10014090', // Interaksjonsdesign (BB1)
  '10014306', // Marked (FMA)
]

// The roles in the prototype, with RAMO as it shows them (ROLES, ROLE_EXTRA,
// LINE_MANAGER, AREA_OWNER, EMPLOYEE and AI_AGENT in prototype/Saman.dc.html),
// and the team types they are relevant for by name (RO-03, Vedlegg 7): the
// project roles replace teameier, teamleder and teammedlem in a prosjektteam,
// and a fagnettverk has a fagkoordinator instead of a teamleder. The roles
// teams work with, but that aren't roles in a team, have none.
export const roles = [
  {
    name: 'Teameier',
    code: 'teameier',
    role: 'Formelt utpekt som teameier ved etablering av teamet. Teameiere bør ha personalansvar for flere av teammedlemmene og/eller et tyngre fagansvar og risikoeierskap rundt teamets leveranser. For team som hører til et innsatsområde vil teameieren fortsatt måtte sørge for at teamet har de nødvendige rammene til å kunne levere, men teameierens ansvar, myndighet og oppgaver vil være avgrenset til drift/linjeoppgaver som ligger i teamet, mens områdeansvarlig vil styre ny utvikling og samkjøringsaktiviteter som kommer via innsatsområdet. Teameier og områdeansvarlig må formelt avtale kapasitetsfordeling og evt. endringer i mandat seg i mellom når et team går inn i et innsatsområde.',
    responsibility:
      'Sikre at teamet leverer i tråd med virksomhetens mål og har de nødvendige rammer.',
    authority: 'Fastsette mandat, mål/OKR, budsjett og prioriteringer på overordnet nivå.',
    tasks:
      'Definere mål og forventninger, godkjenne mandat og teamkontrakt, sikre linjeforankring og riktig bemanning i dialog med andre linjeledere, evaluere teamets måloppnåelse og tilrettelegge for samspill med andre team. Tett dialog med teamleder.',
    teamTypes: ['Produktteam', 'Leveranseteam', 'Støtteteam', 'Fagnettverk'],
  },
  {
    name: 'Teamleder',
    code: 'teamleder',
    role: 'Formelt utpekt som teamleder ved etablering av teamet.',
    responsibility: 'Lede teamets daglige arbeid og måloppnåelse innenfor mandatet.',
    authority:
      'Prioritere daglige aktiviteter, fordele arbeid og følge opp leveranser og kvalitet i tråd med teamets mandat og teamkontrakt.',
    tasks:
      'Planlegge, koordinere, følge opp framdrift og leveranser, rapportere til teameier og tilrettelegge for faglig medarbeiderutvikling.',
    teamTypes: ['Produktteam', 'Leveranseteam', 'Støtteteam'],
  },
  {
    name: 'Teammedlem',
    code: 'teammedlem',
    role: 'Formelt utpekt som teammedlem ved etablering av teamet, eller lagt til underveis ved behov.',
    responsibility: 'Levere faglige bidrag av høy kvalitet i tråd med teamets mål og mandat.',
    authority:
      'Gi faglige anbefalinger og ta faglige avgjørelser innenfor delegert fagområde og avtalte rammer.',
    tasks:
      'Bidra til felles planlegging og vurderinger, utføre oppgaver og sikre faglig kvalitet innenfor eget kompetanseområde: utvikler, designer, jurist og så videre.',
    teamTypes: ['Produktteam', 'Leveranseteam', 'Støtteteam', 'Fagnettverk'],
  },
  {
    name: 'Produkteier',
    code: 'produkteier',
    role: 'Produktteam bør ha produkteier, enten kombinert med teamlederrollen eller som egen rolle i tillegg. Rollen utøves i tråd med anbefaling for produktorganisering i offentlig sektor. Begrepet produktleder brukes ikke i Digdir.',
    responsibility:
      'En produkteier har ansvar for å sikre at produktteamet jobber med de riktige behovene og prioriteringene innenfor produktets mål, mandat og rammer. Rollen skal bidra til at produktet utvikles og forbedres over tid på en måte som gir verdi for brukerne og bidrar til ønskede nytteverdier for virksomheten og samfunnet.',
    authority: 'Forvalter og prioriterer produktkøen innenfor produktets mål, mandat og rammer.',
    tasks:
      'Produkteieren har vanligvis ansvar for å forvalte og prioritere produktkøen, avklare behov og forventninger med interessenter, og sørge for at teamets arbeid henger sammen med produktstrategien og virksomhetens mål.',
    teamTypes: ['Produktteam'],
  },
  {
    name: 'Fagkoordinator',
    code: 'fagkoordinator',
    role: 'Utpekt som koordinator for fagnettverket. Et fagnettverk har ikke teamleder, siden det ikke svarer for en felles leveranse. Koordinatoren er registrert i teamoversikten.',
    responsibility:
      'Ansvar for at nettverket har et tydelig formål, relevant aktivitet og verdi for deltakerne.',
    authority:
      'Beslutter møteform, tema og hvordan kunnskap deles, innenfor formålet nettverket er opprettet for. Kan ikke pålegge deltakerne oppgaver eller leveranser.',
    tasks:
      'Legge til rette for aktivitet, kalle inn og fasilitere samlinger, avklare hvem nettverket er for og hvordan deltakelse fungerer, og sørge for at kunnskap, erfaringer og praksis deles videre.',
    teamTypes: ['Fagnettverk'],
  },
  {
    name: 'Prosjekteier',
    code: 'prosjekteier',
    role: 'Formelt utpekt som prosjekteier ved etablering av prosjektet.',
    responsibility:
      'Sikre at prosjektet leverer i tråd med virksomhetens mål og har de nødvendige rammer.',
    authority: 'Fastsette mandat, mål/OKR, budsjett og prioriteringer på overordnet nivå.',
    tasks:
      'Definere mål og forventninger, godkjenne mandat, sikre linjeforankring og riktig bemanning i dialog med andre linjeledere, evaluere prosjektets måloppnåelse og tilrettelegge for samspill med andre prosjekter. Tett dialog med prosjektleder.',
    teamTypes: ['Prosjektteam'],
  },
  {
    name: 'Prosjektleder',
    code: 'prosjektleder',
    role: 'Formelt utpekt som prosjektleder ved etablering av prosjektet.',
    responsibility: 'Lede prosjektets daglige arbeid og måloppnåelse innenfor mandatet.',
    authority:
      'Prioritere daglige aktiviteter, fordele arbeid og følge opp leveranser og kvalitet i tråd med prosjektets mandat.',
    tasks:
      'Planlegge, koordinere, følge opp framdrift og leveranser, rapportere til prosjekteier og tilrettelegge for faglig medarbeiderutvikling.',
    teamTypes: ['Prosjektteam'],
  },
  {
    name: 'Prosjektdeltaker',
    code: 'prosjektdeltaker',
    role: 'Formelt utpekt som prosjektdeltaker ved etablering av prosjektet, eller lagt til underveis ved behov.',
    responsibility: 'Levere faglige bidrag av høy kvalitet i tråd med prosjektets mål og mandat.',
    authority:
      'Gi faglige anbefalinger og ta faglige avgjørelser innenfor delegert fagområde og avtalte rammer.',
    tasks:
      'Bidra til felles planlegging og vurderinger, utføre oppgaver og sikre faglig kvalitet innenfor eget kompetanseområde: utvikler, designer, jurist og så videre.',
    teamTypes: ['Prosjektteam'],
  },
  {
    name: 'Linjeleder',
    code: 'linjeleder',
    role: 'Formelt ansatt som divisjonsdirektør, avdelingsleder eller seksjonsleder med personalansvar.',
    responsibility:
      'Er ressurseier, har arbeidsgiveransvaret og beslutningsmyndighet i arbeidsforholdet. Har fagansvar og budsjettansvar. Bygger og sikrer riktig kompetansekapasitet basert på behov i linja og i innsatsområdene, sørger for ressurstildeling (allokering). Setter retning og fart på det arbeidet som skal løses i linja. Ivaretar personalansvar og medarbeiderutvikling. Leder strategisk rekruttering og omstilling (kompetanseutvikling).',
    authority:
      'Godkjenner ansettelser og oppsigelser. Setter lønn, godkjenner ferie og fravær. Godkjenner kurs, sertifiseringer og opplæringsbudsjetter og rollebeskrivelser. Bestemmer endelig ressurstildeling ved konflikter.',
    tasks:
      'Gjennomfører medarbeidersamtaler og lønnssamtaler. Følger opp sykefravær og HR-prosesser. Planlegger langsiktige kompetanseløp og kurs. Kjører rekrutteringsprosesser. Matcher konsulenter/ansatte mot ressursforespørsler.',
    teamTypes: [],
  },
  {
    name: 'Områdeansvarlig',
    code: 'omradeansvarlig',
    role: 'Oppnevnt av TLG for ett strategisk innsatsområde, for en tidsavgrenset mandatperiode (evalueres årlig). Rapporterer til Frode og er medlem av porteføljestyret. Hører personalmessig til VSU (Strategi og styring). Er ikke linjeleder og har ikke personalansvar.',
    responsibility:
      'Sikre at summen av det Digdir gjør innen innsatsområdet gir ønsket effekt, innenfor avtalt mandat, økonomiske rammer og ressursallokering. Leveranseansvaret ligger imidlertid hos de teamene som er knyttet til innsatsområdet.',
    authority:
      'Sette retning og prioritere mål, tiltak og behov innenfor sitt innsatsområde. Disponere dedikerte ressurser og midler tildelt området, og prioritere innenfor avtalte bidrag fra linjen. Kan ikke ensidig øke linjens bidrag eller styre teamenes daglige arbeid.',
    tasks:
      'Konkretisere effektmål/OKR for innsatsområdet, holde et samlet porteføljebilde for området, avtale bidrag med linjeledere, vurdere virkemiddelbruken, varsle når målene er truet og gi porteføljestyret beslutningsgrunnlag. Tett dialog med linjeledere/teameiere, produkteiere og teamledere.',
    teamTypes: [],
  },
  {
    name: 'Medarbeider',
    code: 'medarbeider',
    role: 'Formelt ansatt under en divisjonsdirektør, avdelingsleder eller seksjonsleder.',
    responsibility:
      'Utfører arbeidsoppgaver og leverer på avtalte mål. Utviser faglig skjønn innenfor eget ansvarsområde (fagområde). Melder fra om eventuelle risikoer og avvik, kapasitet og belastning og om kompetansen brukes på riktig måte. Tar et aktivt medansvar for egen kompetanseutvikling ved å identifisere egne læringsbehov, søke ny kunnskap og ta initiativ til å utvikle ferdigheter som bidrar til faglig vekst og bedre oppgaveløsning. Og samarbeider med andre til forbedring av leveranser og arbeidsmåter.',
    authority:
      'Tar beslutninger innenfor eget ansvarsområde (fagområde). Eskalerer til relevant leder ang. ev. risiko og avvik.',
    tasks:
      'Utfører avtalte arbeidsoppgaver. Oppfyller avtalte forpliktelser om kompetanseheving. Bidrar til forbedring av leveranser, og måten vi jobber på.',
    teamTypes: [],
  },
  {
    name: 'KI-agent',
    code: 'ki-agent',
    role: 'Kunstig intelligens som deltar i teamets arbeid som støtte, ikke som medlem. Rollen er aktuell for alle team.',
    responsibility: 'Støtte kunnskapsarbeid og effektivisering',
    authority: 'Ingen formell avgjerdsmynde',
    tasks:
      'Analyse, samanfatting, utkast til dokument, idéutvikling, informasjonsinnhenting og automatisert støtte',
    teamTypes: [],
  },
]

// Lists that editors write one point per line.
const lines = (...points: string[]) => points.join('\n')

// The team types in TK-01, described as in the prototype, with what must be
// in place for each (TK-04) from the prototype's wizard results.
export const teamTypes = [
  {
    name: 'Prosjektteam',
    description:
      'Et prosjektteam etableres for å løse en avgrenset oppgave med et definert mål og en tydelig avslutning. Når målet er nådd og oppgaven er løst, kan teamet oppløses.',
    requirements: lines(
      'Et tydelig prosjektmandat som beskriver formål, mål, rammer og myndighet',
      'Prosjekteier, prosjektleder og medlemmer registrert i teamoversikten',
      'En teamkontrakt om samarbeid, kommunikasjon og beslutninger',
      'For større prosjekter: Digdirs prosjektveiviser som støtte',
    ),
  },
  {
    name: 'Støtteteam',
    description:
      'Et støtteteam har et varig ansvar for å skape verdi internt i Digdir, slik at medarbeidere, ledere og andre team kan løse sine oppgaver på en effektiv og god måte.',
    requirements: lines(
      'Et tydelig mandat som beskriver formål, ansvar, mål og handlingsrom',
      'Teameier, teamleder og medlemmer registrert i teamoversikten',
      'En teamkontrakt om samarbeid, kommunikasjon og beslutninger',
    ),
  },
  {
    name: 'Leveranseteam',
    description:
      'Et leveranseteam har et varig og helhetlig ansvar for en definert leveranse som skaper verdi utenfor Digdir. Teamet skal kjenne behovene til brukerne og bruke innsikten til å utvikle, levere og forbedre leveransen over tid.',
    requirements: lines(
      'Et tydelig mandat som beskriver formål, ansvar, mål og handlingsrom',
      'Teameier, teamleder og medlemmer registrert i teamoversikten',
      'En teamkontrakt om samarbeid, kommunikasjon og beslutninger',
    ),
  },
  {
    name: 'Produktteam',
    description:
      'Et produktteam er et leveranseteam med varig og helhetlig ansvar for ett eller flere produkter. Teamet skal ha tilstrekkelig kompetanse, myndighet og handlingsrom til å prioritere ut fra brukerbehov, mål og ønskede effekter.',
    requirements: lines(
      'En produkteier med tydelig ansvar for produktet',
      'Et mandat som beskriver formål, mål, ansvar, rammer og handlingsrom',
      'En produktstrategi: retning, hvem brukerne er og hvilket problem produktet løser',
      'Teameier, teamleder og medlemmer registrert i teamoversikten',
      'En teamkontrakt som avklarer hvordan teamet skal fungere i praksis',
    ),
  },
  {
    name: 'Fagnettverk',
    description:
      'Et fagnettverk samler personer som har et felles fagområde, kompetanse, interesse eller profesjonell bakgrunn, og som ønsker å dele kunnskap, lære av hverandre og utvikle fagområdet. Nettverket kan for eksempel organiseres som et fagforum, nettverk eller laug — eller med et helt annet navn.\n\nI motsetning til et team har et fagnettverk vanligvis ikke ansvar for en felles leveranse eller et felles resultat, og medlemmene har normalt sitt ansvar og sine oppgaver andre steder i organisasjonen.\n\nEt tydelig formål gjør det enklere å skape relevant aktivitet og verdi for deltakerne, samtidig som nettverket beholder den fleksible formen som skiller det fra et team.',
    requirements: lines(
      'Et tydelig formål som beskriver hvorfor nettverket finnes og hva det skal bidra til',
      'Avklart hvem nettverket er for, og hvordan deltakelse og medlemskap fungerer',
      'Én eller flere personer som koordinerer og legger til rette for aktivitet, registrert i Digdirs teamoversikt',
      'Avklart hvordan nettverket skal dele kunnskap, erfaringer og praksis',
    ),
  },
]

// The team type wizard (TK-03): Vedlegg 1 as the prototype's WIZARD has it.
// The prototype adds the question «fellesskap» after «Hovedsakelig nei», so
// Fagnettverk can be reached, and «Vurder» points to «verdi» and «produkt».
// Answers lead to a question by its `key`, which is only for the seed, or to
// a team type by name; one that leads to neither ends the wizard with its own
// hint as advice. Leaves first, so each answer's question exists when it is
// created.
export const wizardQuestions = [
    {
      key: 'produkt',
      title: 'Leveranseteam eller produktteam?',
      intro:
        'Noen leveranser har egenskaper som gjør det hensiktsmessig å organisere og styre dem som produkter. Produktteam kan derfor ses som en særskilt type leveranseteam.',
      considerations: lines(
        'Har leveransen et tydelig problemområde eller behov den løser?',
        'Har den brukere med målbare behov?',
        'Er den levende og endres løpende basert på innsikt, data og tilbakemeldinger?',
        'Har den forretningsmessig betydning, for eksempel gjennom effektivisering, inntekter eller brukeropplevelse?',
      ),
      answers: [
        {
          label: 'Ja, dette har egenskapene til et produkt',
          hint: 'Leveransen bør eies og utvikles av et tverrfaglig team med produkteier.',
          to: { teamType: 'Produktteam' },
        },
        {
          label: 'Nei, men leveransen skaper verdi utenfor Digdir',
          hint: 'En digital løsning, tjeneste, kunnskap eller sammenhengende brukerreise.',
          to: { teamType: 'Leveranseteam' },
        },
      ],
    },
    {
      key: 'verdi',
      title: 'Hvem skal teamet først og fremst skape verdi for?',
      intro: 'Når oppgaven krever et varig team, er neste spørsmål hvem teamet primært skal skape verdi for.',
      considerations: lines(
        'Er mottakerne innbyggere, virksomheter eller offentlig sektor utenfor Digdir?',
        'Eller er de medarbeidere, ledere og andre team i Digdir?',
      ),
      answers: [
        {
          label: 'Primært utenfor Digdir',
          hint: 'Arbeidet er rettet mot innbyggere, virksomheter, offentlig sektor eller andre aktører utenfor Digdir.',
          to: { question: 'produkt' },
        },
        {
          label: 'Primært internt i Digdir',
          hint: 'Arbeidet er rettet mot medarbeidere, ledere eller andre team og enheter i Digdir.',
          to: { teamType: 'Støtteteam' },
        },
      ],
    },
    {
      key: 'slutt',
      title: 'Har oppgaven en definert avslutning?',
      intro: 'Noen oppgaver har et tydelig sluttpunkt, mens andre krever et kontinuerlig ansvar over tid.',
      considerations: lines(
        'Skal teamet nå et definert mål eller levere et bestemt resultat?',
        'Er det mulig å si når oppgaven er ferdig?',
        'Kan teamet oppløses når målet eller resultatet er nådd?',
      ),
      answers: [
        {
          label: 'Ja, oppgaven har en definert avslutning',
          hint: 'Teamet etableres for å løse en avgrenset oppgave og kan oppløses når den er løst.',
          to: { teamType: 'Prosjektteam' },
        },
        {
          label: 'Nei, oppgaven krever kontinuerlig ansvar',
          hint: 'Det vil fortsatt være behov for å utvikle, forvalte, forbedre eller levere noe over tid.',
          to: { question: 'verdi' },
        },
      ],
    },
    {
      key: 'fellesskap',
      title: 'Er formålet å dele kunnskap og utvikle et fagområde?',
      intro:
        'Noen behov handler ikke om å levere noe sammen, men om å lære av hverandre og utvikle faget. Da kan et fagnettverk være riktig form.',
      considerations: lines(
        'Samler dette personer med felles fagområde, kompetanse, interesse eller profesjonell bakgrunn?',
        'Er hovedformålet å dele kunnskap, lære av hverandre og utvikle fagområdet?',
        'Har deltakerne sitt ansvar og sine oppgaver andre steder i organisasjonen?',
        'Er det ingen felles leveranse eller felles resultat de skal svare for?',
      ),
      answers: [
        {
          label: 'Ja, dette handler om fag og læring',
          hint: 'Deltakerne deler fagområde, men har ikke ansvar for en felles leveranse.',
          to: { teamType: 'Fagnettverk' },
        },
        {
          label: 'Nei, ingen av formene passer',
          hint: 'Verken team eller fagnettverk treffer behovet. Vurder om oppgaven kan løses gjennom individuelt ansvar eller enklere koordinering i linjen.',
          to: null,
        },
      ],
    },
    {
      key: 'team',
      isStart: true,
      title: 'Egner oppgaven seg for teamarbeid?',
      intro:
        'Team er en egnet arbeidsform når oppgaven løses bedre gjennom tett samarbeid og felles ansvar enn ved at enkeltpersoner arbeider hver for seg og koordinerer ved behov.',
      considerations: lines(
        'Krever oppgaven at flere personer samarbeider tett for å lykkes?',
        'Er personene gjensidig avhengige av hverandres arbeid, kompetanse eller perspektiver?',
        'Har de et felles mål eller resultat som de sammen kan ta ansvar for?',
        'Krever oppgaven løpende koordinering, problemløsning eller prioritering?',
        'Er det en fordel at de som utfører arbeidet lærer, tilpasser seg og tar beslutninger sammen?',
      ),
      answers: [
        {
          label: 'Hovedsakelig ja',
          hint: 'Oppgaven kan egne seg godt for teamarbeid. Gå videre og vurder hva slags team som trengs.',
          to: { question: 'slutt' },
        },
        {
          label: 'Hovedsakelig nei',
          hint: 'Det er ikke sikkert team er den mest hensiktsmessige arbeidsformen. Vurder om oppgaven kan løses gjennom individuelt ansvar, enklere koordinering i linjen, eller som et fagnettverk.',
          to: { question: 'fellesskap' },
        },
      ],
    },
] as const

// Every team type by name, for the tools that suit all of them.
const allTeamTypes = teamTypes.map((type) => type.name)

// The principles in Vedlegg 6 of the specification, numbered within their area:
// 1–6 apply to everyone, T1 is about teams, L1 and L2 are leadership principles
// and A1 is an architecture principle.
export const principles = [
  {
    number: 1,
    title: 'Vi løser reelle brukerbehov',
    area: 'felles',
    description:
      'Vi starter med å forstå hvem vi gjør det for og blir kjent med brukeren vår – innbygger, næringsliv, offentlig sektor eller egne kolleger - gjennom brukerorientering. Vi kartlegger behov, tester løsninger og prioriterer det som skaper mest verdi for flest, med hensyn prinsipper for digital inkludering.',
  },
  {
    number: 2,
    title: 'Vi jobber helhetlig og tverrfaglig',
    area: 'felles',
    description:
      'Vi etterstreber å levere med et tverrfaglig perspektiv der det er hensiktsmessig. Vi ser hvordan våre leveranser henger sammen med andre team, produkter, tjenester og brukerreiser. Vi koordinerer avhengigheter aktivt og jobber for at brukeren opplever en sømløs tjeneste – uavhengig av hvor mange team eller miljøer som er involvert.',
  },
  {
    number: 1,
    title: 'Vi bygger stabile team med riktig kapasitet og god forankring',
    area: 'team',
    description:
      'Vi etablerer team med faste medlemmer og tilstrekkelig kapasitet til å levere. Vi unngår å «tynne ut» team med for mange parallelle oppgaver eller hyppige bytter av medlemmer. Stabilitet gir bedre flyt, mindre kontekstbytte og høyere kvalitet. Alle team har egen teameier og teamleder samt definert handlingsrom gjennom eget mandat og teamkontrakt. Team som er definert som produktteam bør ha en produkteier (kombinert med teamlederrollen eller i tillegg) og følger prinsipper for produktorganisering.',
  },
  {
    number: 3,
    title: 'Vi måler effekt, ikke bare aktivitet gjennom tydelige mål og frihet under ansvar',
    area: 'felles',
    description:
      'Team og medarbeidere får klare mål knyttet til effekt og samfunnsnytte gjennom nyttestyring, ikke detaljerte oppgavelister. Innenfor disse målene har teamet og medarbeiderne myndighet til å velge hvordan de jobber – så lenge de holder seg innenfor avtalte rammer og søker avklaring når det trengs, i tråd med Tight-loose-tight ledelse. Vi følger opp team på resultater og samfunnseffekt, ikke på hvor mange oppgaver som er utført. I Digdir bruker vi OKR-er som målingssystem for å holde fokus på det som virkelig betyr noe for brukerne og samfunnet.',
  },
  {
    number: 4,
    title: 'Vi leverer i korte, læringsdrevne sykluser',
    area: 'felles',
    description:
      'Vi jobber iterativt, tester tidlig og ofte, og tilpasser oss basert på tilbakemeldinger og data i tråd med smidige arbeidsmetoder. Korte sykluser i form av sprinter og MVPer gir oss mulighet til å lære underveis, redusere risiko og øke farten på det som virker.',
  },
  {
    number: 5,
    title: 'Vi deler åpent og lærer sammen',
    area: 'felles',
    description:
      'Kode, dokumentasjon, metoder og lærdommer deles åpent internt. Vi feirer både suksesser og feil – så lenge vi lærer av dem. Vi har en kultur hvor det er trygt å stille spørsmål, si ifra og utfordre hverandre respektfullt. Alle team gjennomfører retrospektive øvelser og/eller helsesjekk med jevne mellomrom og bidrar i demoer eller erfaringsutveksling for å systematisere læring.',
  },
  {
    number: 6,
    title: 'Vi utvikler medarbeiderskap sammen',
    area: 'felles',
    description:
      'Medarbeiderskap handler om hvordan vi forholder oss til oppgavene våre, til Digdir og til hverandre. Det er et forpliktende samspill der vi som medarbeidere og ledere sammen tar ansvar for samarbeid, utvikling og resultater. Når vi eier egne oppgaver, bidrar på tvers og handler i tråd med Digdirs verdier, skaper vi en kultur preget av tillit, engasjement og gode resultater.',
  },
  {
    number: 1,
    title: 'Vi leder gjennom tydelig retning og handlingsrom',
    area: 'ledelse',
    description:
      'Ledere setter tydelige mål og rammer – og gir team og medarbeidere frihet til å finne løsninger innenfor dem. Vi leder etter tight-loose-tight-prinsippet: stramme nok rammer til å sikre retning og samspill, løse nok til å gi autonomi og eierskap, og tett nok oppfølging til å lære underveis og justere kursen når det trengs. Ledere tar initiativ som styrker samarbeid, involvering og leveranser.',
  },
  {
    number: 2,
    title: 'Vi prioriterer i fellesskap',
    area: 'ledelse',
    description:
      'Porteføljestyret samordner tiltak som går på tvers av divisjonene, og delegerer det divisjonene kan eie selv. Prioritering skjer i dialog, ikke gjennom parallelle køer.',
  },
  {
    number: 1,
    title: 'Vi gjenbruker før vi bygger nytt',
    area: 'arkitektur',
    description:
      'Vi ser etter nasjonale fellesløsninger, felles komponenter og eksisterende data før vi lager noe eget. Nye løsninger skal passe inn i nasjonal arkitektur og følge etablerte standarder.',
  },
] as const

// The toolbox in the prototype (TOOLS), with team types by name from its «For
// hvem». A tool every team can use is linked to every team type, as the roles
// are. Links only where the prototype names a real site. `responsible` is an
// employee number (VK-09); two tools have nobody.
export const tools = [
  {
    name: 'Teammandat',
    toolType: 'mal',
    responsible: '1014',
    teamTypes: ['Produktteam', 'Leveranseteam', 'Støtteteam', 'Fagnettverk'],
    description:
      'Sier hvorfor teamet finnes, hva det har ansvar for, hvilket handlingsrom det har og hvordan det skal skape verdi over tid.',
    resources: [],
  },
  {
    name: 'Prosjektmandat',
    toolType: 'mal',
    responsible: '1003',
    teamTypes: ['Prosjektteam'],
    description: 'Beskriver formål, mål, rammer og myndighet for et prosjekt med definert start og slutt.',
    resources: [],
  },
  {
    name: 'Teamkontrakt',
    toolType: 'mal',
    responsible: '1014',
    teamTypes: allTeamTypes,
    description:
      'Avklarer hvordan medlemmene skal samarbeide, kommunisere, ta beslutninger og håndtere uenighet.',
    resources: [],
  },
  {
    name: 'OKR',
    toolType: 'metode',
    responsible: '1006',
    teamTypes: allTeamTypes,
    description:
      'Målstyring som holder fokus på hva teamet vil oppnå og hvordan suksess måles. Fungerer best når strategisk retning ovenfra møter operativt eierskap i teamene.',
    resources: [],
  },
  {
    name: 'Prosjektveiviseren',
    toolType: 'veileder',
    responsible: '1003',
    teamTypes: ['Prosjektteam'],
    description:
      'Digdirs støtte for planlegging, organisering og gjennomføring av større eller mer komplekse prosjekter.',
    // The address the specification links to.
    resources: [{ label: 'Prosjektveiviseren', url: 'https://prosjektveiviseren.digdir.no/' }],
  },
  {
    name: 'Produktorganisering i offentlig sektor',
    toolType: 'veileder',
    responsible: '1005',
    teamTypes: ['Produktteam'],
    description:
      'Anbefaling som gir veiledning om produktorganisering, og som bør brukes ved etablering og videreutvikling av produktteam.',
    resources: [],
  },
  {
    name: 'Retrospektiv',
    toolType: 'metode',
    responsible: '1014',
    teamTypes: allTeamTypes,
    description: 'Fast øvelse der teamet ser tilbake på perioden og blir enige om hva som skal endres.',
    resources: [],
  },
  {
    name: 'DevOps',
    toolType: 'metode',
    responsible: '1009',
    teamTypes: ['Produktteam'],
    description:
      'Arbeidsmåte der utvikling og drift er samlet i samme team, med små og hyppige endringer, automatisert testing og utrulling, og tett oppfølging av løsningen i bruk.',
    resources: [],
  },
  {
    name: 'Helsesjekk for team',
    toolType: 'metode',
    responsible: '1014',
    teamTypes: allTeamTypes,
    description: 'Jevnlig pulsmåling av samarbeid, mestring og retning i teamet.',
    resources: [],
  },
  {
    name: 'Produktstrategi',
    toolType: 'mal',
    responsible: '1008',
    teamTypes: ['Produktteam'],
    description: 'Beskriver produktets retning, hvem brukerne er og hvilket problem produktet løser for dem.',
    resources: [],
  },
  {
    name: 'Team Restart',
    toolType: 'metode',
    responsible: '1006',
    teamTypes: allTeamTypes,
    description:
      'Opplegg for å starte et etablert team på nytt, for eksempel etter endringer i mandat, sammensetning eller retning.',
    resources: [],
  },
  {
    name: 'KI Skills Bibliotek',
    toolType: 'verktoy',
    teamTypes: allTeamTypes,
    description: 'Samling av ferdige KI-ferdigheter som team kan ta i bruk og dele med hverandre.',
    resources: [],
  },
  {
    name: 'Begrepskatalogen',
    toolType: 'verktoy',
    responsible: '1016',
    teamTypes: allTeamTypes,
    description: 'Nasjonal katalog for begrepsdefinisjoner. Begreper i ilag kan kobles til definisjoner her.',
    resources: [{ label: 'Begrepskatalogen på data.norge.no', url: 'https://data.norge.no/concepts' }],
  },
  {
    name: 'Figma',
    toolType: 'verktoy',
    responsible: '1018',
    teamTypes: allTeamTypes,
    description: 'Digdir har lisens. Brukes til design, skisser og samarbeid om grensesnitt.',
    resources: [{ label: 'Åpne Figma', url: 'https://www.figma.com' }],
  },
] as const

// Team types by name, the user groups the team delivers to (TO-14),
// members by employeeNumber with their roles by name and, for some, what
// they contribute to the team with (RO-08),
// following the roles recommended for each team type (RO-03), and the tools
// the team uses by name (VK-06), and links to the team's own resources (TO-18):
// made-up names, at the front pages of the services they would be on.
export const teams = [
  {
    name: 'Team Skjemabygger',
    teamType: 'Produktteam',
    userGroups: ['offentleg-sektor', 'innbyggarar'],
    description: 'Utvikler og forvalter verktøyet for å lage digitale skjema.',
    tools: ['Teammandat', 'OKR', 'DevOps', 'Figma'],
    links: [
      { label: 'Brukerveiledning for skjemabyggeren', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'Arkitektur og beslutninger', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'skjemabygger-frontend', url: 'https://github.com', type: 'kodelager' },
      { label: 'skjemabygger-api', url: 'https://github.com', type: 'kodelager' },
      { label: 'Skisser og prototyper', url: 'https://www.figma.com', type: 'verktoy' },
      { label: '#team-skjemabygger', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: 'Tavla for sprinten', url: 'https://digdir.atlassian.net', type: 'oppgavestyring' },
      { label: 'Teamets retrotavle', url: 'https://miro.com' },
    ],
    members: [
      { person: '1005', roles: ['Teameier'] },
      { person: '1008', roles: ['Teamleder', 'Produkteier'] },
      { person: '1012', roles: ['Teammedlem'], contributesToTeamWith: 'Frontendutvikler' },
      { person: '1013', roles: ['Teammedlem'], contributesToTeamWith: 'Backendutvikler' },
      { person: '1018', roles: ['Teammedlem'], contributesToTeamWith: 'QA' },
    ],
  },
  {
    name: 'Team Innlogging',
    teamType: 'Leveranseteam',
    userGroups: ['offentleg-sektor', 'innbyggarar', 'naeringslivet'],
    description: 'Leverer innloggingsløsningen til offentlige tjenester.',
    tools: ['Teammandat', 'Teamkontrakt', 'Retrospektiv'],
    links: [
      { label: 'Integrasjonsguide for tjenesteeiere', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'innlogging-core', url: 'https://github.com', type: 'kodelager' },
      { label: 'innlogging-admin', url: 'https://github.com', type: 'kodelager' },
      { label: '#team-innlogging', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: '#innlogging-drift', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: 'Backlog for innlogging', url: 'https://digdir.atlassian.net', type: 'oppgavestyring' },
    ],
    members: [
      { person: '1004', roles: ['Teameier'] },
      { person: '1007', roles: ['Teamleder'] },
      { person: '1009', roles: ['Teammedlem'], contributesToTeamWith: 'Backendutvikler' },
      { person: '1010', roles: ['Teammedlem'], contributesToTeamWith: 'Security Champion' },
      { person: '1017', roles: ['Teammedlem'], contributesToTeamWith: 'Databaseansvarlig' },
      { person: '1019', roles: ['Teammedlem'] },
    ],
  },
  {
    name: 'Prosjekt Nytt intranett',
    teamType: 'Prosjektteam',
    userGroups: ['interne'],
    description: 'Erstatter dagens intranett innen utgangen av 2027.',
    tools: ['Prosjektmandat', 'Prosjektveiviseren'],
    links: [
      { label: 'Prosjektplan for nytt intranett', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'Innsikt fra brukerintervjuene', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'Skisser av forsiden', url: 'https://www.figma.com', type: 'verktoy' },
      { label: '#prosjekt-intranett', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: 'Milepæler og leveranser', url: 'https://digdir.atlassian.net', type: 'oppgavestyring' },
    ],
    members: [
      { person: '1003', roles: ['Prosjekteier'] },
      { person: '1006', roles: ['Prosjektleder'] },
      { person: '1014', roles: ['Prosjektdeltaker'] },
      { person: '1015', roles: ['Prosjektdeltaker'] },
      { person: '1011', roles: ['Prosjektdeltaker'] },
    ],
  },
  {
    name: 'Støtteteam Arbeidsflate',
    teamType: 'Støtteteam',
    userGroups: ['interne'],
    description: 'Gir de andre teamene felles verktøy og arbeidsflater.',
    tools: [],
    links: [
      { label: 'Slik bestiller du en arbeidsflate', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: 'arbeidsflate-maler', url: 'https://github.com', type: 'kodelager' },
      { label: '#arbeidsflate-hjelp', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: 'Innmeldte ønsker', url: 'https://digdir.atlassian.net', type: 'oppgavestyring' },
    ],
    members: [
      { person: '1002', roles: ['Teameier'] },
      { person: '1016', roles: ['Teamleder'] },
      { person: '1020', roles: ['Teammedlem'] },
    ],
  },
  {
    name: 'Fagnettverk for universell utforming',
    teamType: 'Fagnettverk',
    userGroups: ['interne'],
    description: 'Deler kunnskap om universell utforming på tvers av divisjonene.',
    tools: [],
    links: [
      { label: 'Sjekkliste for universell utforming', url: 'https://digdir.atlassian.net', type: 'dokumentasjon' },
      { label: '#fagnettverk-uu', url: 'https://slack.com', type: 'kommunikasjon' },
      { label: 'Opptak fra fagdagene', url: 'https://www.youtube.com' },
    ],
    members: [
      { person: '1006', roles: ['Teameier'] },
      { person: '1012', roles: ['Fagkoordinator'] },
      { person: '1018', roles: ['Teammedlem'] },
      { person: '1010', roles: ['Teammedlem'] },
    ],
  },
] as const

// Mandates (TO-09, LO-02), made up. Each in a different state: approved,
// approved with a new draft on top that is shown beside it, never approved,
// incomplete and shown as a draft, and a unit's. `approvedAt` publishes the
// mandate; `draft` is saved after it. `publishDraft` shows the draft to
// readers (ADR-0013).
type MandateText = Partial<Record<'problem' | 'outcomes' | 'expectations' | 'collaboration', string>> & {
  publishDraft?: boolean
}

export const mandates: (MandateText & {
  team?: string
  unit?: string
  approvedAt?: string
  draft?: MandateText
})[] = [
  {
    team: 'Team Skjemabygger',
    approvedAt: '2026-09-15',
    problem:
      'Offentlige virksomheter bruker mye tid på å lage og vedlikeholde skjema, og mange skjema er vanskelige å fylle ut. Se [innsikten fra brukerintervjuene](https://example.com/innsikt).',
    outcomes:
      '- Virksomhetene lager et nytt skjema på under en dag.\n- Flere enn 90 % av skjemaene består testene for universell utforming.',
    expectations:
      'Teamet eier skjemaverktøyet og svarer for drift og videreutvikling. Teamet rapporterer til teameier, og prioriterer innenfor rammene i porteføljeforum.',
    collaboration:
      'Samarbeider tett med **Team Innlogging** om innlogging i skjema, og med Brukeropplevelse og design om komponentene.',
  },
  {
    team: 'Team Innlogging',
    approvedAt: '2026-10-01',
    problem: 'Innbyggere og virksomheter trenger en sikker og enkel innlogging til offentlige tjenester.',
    outcomes: 'Innloggingen er tilgjengelig 99,9 % av tiden, og færre brukere trenger hjelp til å logge inn.',
    expectations: 'Teamet eier innloggingsløsningen og svarer for drift, sikkerhet og videreutvikling.',
    collaboration: 'Samarbeider med tjenesteeierne som bruker løsningen, og med Team Skjemabygger.',
    draft: {
      outcomes:
        'Innloggingen er tilgjengelig 99,95 % av tiden, færre brukere trenger hjelp, og alle tjenester har tatt i bruk den nye påloggingsflyten.',
      publishDraft: true,
    },
  },
  {
    team: 'Støtteteam Arbeidsflate',
    problem: 'Teamene i Digdir bruker ulike verktøy for det samme, og bruker tid på å sette dem opp.',
    publishDraft: true,
  },
  {
    unit: '10003276', // Utvikling (FUT)
    approvedAt: '2026-08-20',
    problem: 'Fellesløsningene må utvikles i takt med behovene til virksomhetene som bruker dem.',
    outcomes: 'Fellesløsningene leveres med jevn kvalitet, og nye behov kommer raskere i produksjon.',
    expectations: 'Avdelingen svarer for utvikling og drift av fellesløsningene, og for kompetansen som trengs.',
    collaboration: 'Samarbeider med Strategi og forretningsutvikling om prioriteringer, og med teamene om leveransene.',
  },
]

// Concepts from the prototype (TERMS), with the inflected forms to match
// (BG-06). Explained automatically where the prototype did (TERM_TIPS); common
// words like «team» are not.
export const concepts = [
  {
    name: 'Rammeverk',
    definition:
      'En overordnet struktur, et sett med regler, retningslinjer eller standarder som brukes som grunnlag for å bygge eller organisere noe annet. ilag beskriver hvordan vi i Digdir ønsker å jobbe for best mulig å levere på formålet vårt.',
    sources: ['ilag'],
    variants: ['rammeverket'],
    autoLink: true,
  },
  {
    name: 'Team',
    definition:
      'En gruppe Digdir-medarbeidere, og eventuelt eksterne, som arbeider sammen om leveranser.',
    sources: ['ilag'],
    variants: ['teamet', 'teamene'],
    autoLink: false,
  },
  {
    name: 'Enhet',
    definition:
      'En gruppe Digdir-medarbeidere i linjeorganisasjonen: divisjon, avdeling eller seksjon.',
    sources: ['ilag'],
    variants: ['enheten', 'enheter', 'enhetene'],
    autoLink: false,
  },
  {
    name: 'Leveranse',
    definition:
      'Alt som skapes av eller kommer ut av et team eller prosjekt. Kan være et digitalt produkt, en rapport, et arrangement, en prosess eller daglig drift.',
    sources: ['ilag'],
    variants: ['leveransen', 'leveranser', 'leveransene'],
    autoLink: false,
  },
  {
    name: 'Teammandat',
    definition:
      'Beskriver hvorfor teamet finnes, teamets ansvar, handlingsrom og hvordan det skal skape verdi over tid.',
    sources: ['ilag'],
    variants: ['teammandatet', 'teammandater'],
    autoLink: true,
  },
  {
    name: 'Teamkontrakt',
    definition:
      'Beskriver samarbeidet innad i teamet: hvordan medlemmene skal jobbe sammen for å lykkes med mandatet.',
    sources: ['team-agile'],
    variants: ['teamkontrakten', 'teamkontrakter'],
    autoLink: true,
  },
  {
    name: 'RAMO',
    definition:
      'Rolle, ansvar, myndighet og oppgaver. Strukturmodell som gir en tydelig beskrivelse av hva en rolle innebærer.',
    sources: ['ilag'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'OKR',
    definition:
      'Objectives and key results. Målstyringsverktøy som hjelper team å fokusere på hva de ønsker å oppnå og hvordan suksess måles.',
    sources: ['ilag', 'produktveilederen'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Innsatsområde',
    definition:
      'Prioritert strategisk område opprettet av porteføljestyret, med egen områdeansvarlig som koordinerer relevante tverrgående team mot felles mål.',
    sources: ['digdir-2-0'],
    variants: ['innsatsområdet', 'innsatsområder', 'innsatsområdene'],
    autoLink: true,
  },
  {
    name: 'Tverrgående team',
    definition:
      'Team satt sammen av ressurser fra flere divisjoner, for eksempel et produktteam med medlemmer fra PRT og TDU.',
    sources: ['digdir-2-0'],
    variants: ['tverrgående teamet', 'tverrgående teamene'],
    autoLink: true,
  },
  {
    name: 'Porteføljestyret',
    definition:
      'Toppledergruppen i rollen der de beslutter strategisk retning og prioriteringer, og oppretter, følger opp og legger ned innsatsområder og programmer.',
    sources: ['digdir-2-0'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Tight-loose-tight',
    definition:
      'Ledelsesform der mål og rammer er tydelige, mens teamet selv velger hvordan arbeidet gjøres, og resultatet følges opp.',
    sources: ['ilag', 'produktveilederen'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Produkteier',
    definition:
      'En produkteier har ansvar for å sikre at produktteamet jobber med de riktige behovene og prioriteringene innenfor produktets mål, mandat og rammer. Produkteieren har vanligvis ansvar for å forvalte og prioritere produktkøen, avklare behov og forventninger med interessenter, og sørge for at teamets arbeid henger sammen med produktstrategien og virksomhetens mål.',
    sources: ['produktveilederen'],
    variants: ['produkteieren', 'produkteiere'],
    autoLink: true,
  },
  {
    name: 'Retrospektiv',
    definition:
      'Retrospektiv er en metode der teamet ser tilbake på arbeidet og arbeidsmetode for å lære og forbedre seg. Teamet vurderer hva som fungerte godt, hva som bør forbedres, og hvilke tiltak som kan gjøre neste arbeidsrunde bedre.',
    sources: ['smidige-begreper', 'produktveilederen'],
    variants: ['retrospektivet', 'retrospektiver'],
    autoLink: true,
  },
  {
    name: 'Produkttrio',
    definition:
      'Et produktteam bør normalt dekke minst tre perspektiver: fag/forvaltning, brukeropplevelse/design og teknologi/data. I offentlig tjenesteutvikling er det ofte også behov for juridisk kompetanse, og når dette perspektivet legges til omtales det noen ganger som en produktkvartett.',
    sources: ['produktveilederen'],
    variants: ['produkttrioen'],
    autoLink: true,
  },
  {
    name: 'Teknisk gjeld',
    definition:
      'Vedlikeholdsetterslep som oppstår over tid dersom man ikke setter av nok tid og ressurser til å forbedre og rydde opp i den tekniske løsningen fortløpende. Teknisk gjeld gjør det gradvis vanskeligere og dyrere å endre eller videreutvikle produktet.',
    sources: ['produktveilederen'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Smidig styring',
    definition:
      'En måte å lede og prioritere utviklingsarbeid på der en styrer etter mål og effekt, fremfor detaljerte planer og milepæler. Målet er å få bedre flyt, raskere forbedringer og mer kontroll gjennom hyppig oppfølging og brukerinnsikt.',
    sources: ['produktveilederen'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Produktorganisering',
    definition:
      'Tverrfaglig organisering av utvikling og forvaltning rundt et produkt, eller tjeneste, istedenfor funksjonelle avdelinger eller midlertidige strukturer som prosjekter. Produktorganisering skifter fokus fra funksjonelle siloer og midlertidige prosjekter til varige, autonome produktteam som trinnvis forbedrer helhetlige produkter basert på brukernes tilbakemeldinger.',
    sources: ['produktveilederen'],
    variants: [],
    autoLink: true,
  },
  {
    name: 'Helsesjekk',
    definition:
      'En regelmessig evaluering av teamets trivsel, samarbeid og arbeidsforhold. Teamet vurderer ulike områder som motivasjon, kommunikasjon, kvalitet og flyt, for å avdekke utfordringer tidlig og iverksette forbedringstiltak.',
    sources: ['produktveilederen'],
    variants: ['helsesjekken', 'helsesjekker'],
    autoLink: true,
  },
  {
    name: 'Kanban',
    definition:
      'Kanban er en smidig metode som brukes for å visualisere arbeid, begrense pågående arbeid og skape bedre flyt. Arbeidet vises ofte på en tavle der oppgaver flyttes mellom ulike steg.',
    sources: ['smidige-begreper'],
    variants: [],
    autoLink: false,
  },
  {
    name: 'Sprint',
    definition:
      'En sprint er en fast tidsboks i Scrum. I løpet av sprinten prioriterer, planlegger og leverer teamet et inkrement eller en del av en større løsning. En sprint varer ofte to, tre eller fire uker.',
    sources: ['smidige-begreper', 'produktveilederen'],
    variants: ['sprinten', 'sprinter'],
    autoLink: false,
  },
] as const

// Users to log in as with a password, linked to people in the teams above.
export const users = [
  { person: '1008', email: 'teamleder@example.com', description: 'teamleder for Team Skjemabygger' },
  { person: '1004', email: 'teameier@example.com', description: 'teameier for Team Innlogging' },
  { person: '1012', email: 'ihaugen@example.com', description: 'teammedlem and fagkoordinator, edits no team' },
  { person: '1003', email: 'enhetsleder@example.com', description: 'enhetsleder for Digital strategi og samordning, edits its mandate and no team' },
  { person: '1014', email: 'verktoyansvarlig@example.com', description: 'responsible for Teammandat and three more tools, edits no team' },
  { person: '1006', email: 'teameier-verktoyansvarlig@example.com', description: 'teameier for Fagnettverk for universell utforming, and responsible for OKR and Team Restart' },
  { person: '1009', email: 'innholdsansvarlig@example.com', description: 'content owner of Prinsipper and Porteføljestyring, edits no team' },
  { person: '1015', email: 'redaktor@example.com', description: 'redaktør for shared content, edits no team', roles: ['editor'] },
  { person: '1020', email: 'hr@example.com', description: 'HR, sets unit leaders and people\'s photos, edits no team', roles: ['hr'] },
] as const

// Reported errors (TB-01) on a team, a unit and a page for all of Digdir, for
// the administrators, and on membership, for the team too (TB-02). `reporter` is a user above, or none for
// anonymous feedback (TB-05).
export const feedback = [
  {
    team: 'Team Skjemabygger',
    reporter: 'ihaugen@example.com',
    category: 'annet',
    subject: 'Verktøyene til teamet',
    status: 'ny',
    text: 'Teamet bruker ikke lenger Figma, men Penpot.',
  },
  {
    // As the icon by the name on a team's page sends it (TB-06).
    team: 'Team Skjemabygger',
    reporter: 'ihaugen@example.com',
    category: 'medlemskap',
    status: 'ny',
    text: 'Ida Haugen står oppført som medlem av Team Skjemabygger (Teammedlem), men er ikke med i teamet.',
  },
  {
    unit: '10008675', // Digital strategi og samordning
    category: 'annet',
    subject: 'Beskrivelsen av enheten',
    status: 'under-arbeid',
    text: 'Beskrivelsen nevner en seksjon som ble lagt ned i fjor.',
  },
  {
    page: '/verktoy/verktoykasse',
    reporter: 'teamleder@example.com',
    category: 'annet',
    subject: 'Maler i verktøykassen',
    status: 'ny',
    text: 'Verktøykassen mangler en mal for retrospektiv.',
  },
  {
    // Already handled, so it isn't among the open feedback.
    page: '/organisering/team',
    category: 'annet',
    subject: 'Teamtypene',
    status: 'rettet',
    text: 'Det var uklart hva forskjellen på et team og et fagnettverk er.',
  },
  {
    // As the form on Teamoversikt sends it (TB-07). People by employee number.
    page: '/organisering/team',
    reporter: 'ihaugen@example.com',
    category: 'nytt-team',
    status: 'ny',
    text: 'Nytt team: Team Datadeling',
    newTeam: {
      name: 'Team Datadeling',
      owner: '1004',
      lead: '1016',
      members: ['1012', '1017'],
      teamType: 'Produktteam',
      userGroups: ['offentleg-sektor'],
      description: 'Skal gjøre det enklere å dele data mellom offentlige virksomheter.',
    },
  },
  {
    // As the form in Verktøykassen sends it (TB-08). The person by employee number.
    page: '/verktoy/verktoykasse',
    reporter: 'teamleder@example.com',
    category: 'nytt-verktoy',
    status: 'ny',
    text: 'Nytt verktøy: Miro',
    newTool: {
      name: 'Miro',
      toolType: 'verktoy',
      description: 'Digital tavle for workshops og planlegging, som flere team allerede bruker.',
      responsible: '1016',
      linkLabel: 'Åpne Miro',
      url: 'https://miro.com',
    },
  },
] as const

// The styringsfundament (SF-01), with the prototype's texts. The prototype's
// PDFs are linked in the markdown where GitHub Pages publishes the prototype,
// so the seed needs no uploads.
const prototypeDoc = (name: string) => `https://digdir.github.io/ilag/assets/docs/${name}.pdf`
const link = (label: string, href: string) => `[${label}](${href})`
const bullets = (...items: string[]) => items.map((item) => `- ${item}`).join('\n')
const paragraphs = (...items: string[]) => items.join('\n\n')

export const governanceFoundation = {
  intro:
    'Digdirs visjon, samfunnsoppdrag, målbilde, verdier, brukergrupper og institusjonelle roller, samlet på én side.',
  notice:
    'MVP under testing i lederlaget fram til november. Fundamentet blir evaluert og justert av fasiliteringsgruppen i desember.',
  footnote:
    'Styringsfundamentet er inspirert av kompasset til Mattilsynet og strategy house-modellen, og samler Digdirs strategiske og kulturmessige ambisjonar på éin stad.',
  vision: 'ilag for ein enklare digital kvardag',
  mission: 'Vi bidrar til ein effektiv, brukerretta og samordna digitalisering av offentleg sektor',
  documents: [
    {
      title: 'Regelverk',
      tag: 'Varig',
      summary:
        'Bevilgningsreglementet, økonomireglementet og bestemmelsene om økonomistyring i staten gir føringene for virksomhetsstyringen',
      details: paragraphs(
        bullets(
          'Digdir er et ordinært forvaltningsorgan og en bruttobudsjettert virksomhet.',
          'Regelverket gjelder for hele staten og er grunnlaget for budsjett, regnskap og fullmakter.',
        ),
        link(
          'Bevilgningsreglementet',
          'https://www.regjeringen.no/no/tema/okonomi-og-budsjett/statlig-okonomistyring/bevilgningsreglementet/id439274/',
        ),
        link(
          'Reglement og bestemmelser om økonomistyring i staten',
          'https://www.regjeringen.no/no/tema/okonomi-og-budsjett/statlig-okonomistyring/reglement-for-okonomistyring-i-staten/id438887/',
        ),
      ),
    },
    {
      title: 'Hovedinstruksen',
      tag: 'Varig',
      summary:
        'Hovedinstruksen fastsettes av Digdirs eierdepartementet, Digitaliserings- og forvaltningsdepartementet (DFD)',
      details: paragraphs(
        bullets(
          'Beskriver Digdirs samfunnsoppdrag, myndighet og ansvar.',
          'Fastsetter krav til styringsdialog og rapportering (kap. 3.3).',
          'Gjeldende instruks er fra 8. januar 2025.',
        ),
        link('Hovudinstruks for Digdir 2025 (PDF)', prototypeDoc('hovudinstruks-2025')),
      ),
    },
    {
      title: 'Tildelingsbrevet',
      tag: 'Årlig',
      summary:
        'Gjennom tildelingsbrevet gir DFD resultatmål, prioriteringer, oppdrag, rapporteringskrav og økonomiske rammer for det enkelte budsjettår',
      details: paragraphs(
        'Gjennom året kommer supplerende tildelingsbrev og egne oppdragsbrev.',
        link('Tildelingsbrev 2026 (PDF)', prototypeDoc('tildelingsbrev-2026')),
        link(
          'Supplerende tildelingsbrev nr. 1 (PDF)',
          prototypeDoc('tildelingsbrev-2026-supplerende-1'),
        ),
        link(
          'Supplerende tildelingsbrev nr. 2 (PDF)',
          prototypeDoc('tildelingsbrev-2026-supplerende-2'),
        ),
        link(
          'Utredningsoppdrag om tungregning for KI (PDF)',
          prototypeDoc('utredningsoppdrag-tungregning-ki'),
        ),
      ),
    },
  ],
  goals: [
    {
      title: 'Vi fremmer samordning og prioritering for en mer effektiv offentleg sektor',
      summary: 'Utarbeider og forvaltar eit nasjonalt vegkart for digitaliseringsstrategien.',
      details: paragraphs(
        bullets(
          'Er den føretrekte kunnskapskjelda for tverrgåande digitaliseringsbehov.',
          'Utarbeider og forvaltar eit nasjonalt vegkart for digitaliseringsstrategien.',
          'Gir tydelege råd om korleis digitalisering kan gi størst samfunnsnytte.',
          'Utviklar nye modellar for finansiering, styring og samarbeid om felles digitalisering.',
          'Leverer sikre, effektive og nyttige fellesløysingar',
        ),
        link(
          'Les meir om målet på digdir.no',
          'https://www.digdir.no/digdir/vi-fremmer-samordning-og-prioritering-en-mer-effektiv-offentlig-sektor/7213',
        ),
      ),
    },
    {
      title: 'Vi leder an i ansvarleg og innovativ bruk av data og kunstig intelligens',
      summary: 'Vidareutviklar felles infrastruktur og arkitektur for sikker og effektiv deling og bruk av data på tvers av offentleg og privat sektor.',
      details: paragraphs(
        bullets(
          'Vidareutviklar felles infrastruktur og arkitektur for sikker og effektiv deling og bruk av data på tvers av offentleg og privat sektor.',
          'Gir rettleiing, byggjer kompetanse og deler erfaringar som gjer det enklare å ta i bruk data og KI.',
          'Bruker KI-Noreg til å styrkje innsatsen på området og gi rettleiing for trygg og ansvarleg bruk av KI.',
          'Vidareutviklar, saman med andre, nasjonale standardar, referansearkitektur og felleskomponentar for ansvarleg og innovativ bruk av KI i offentleg sektor.',
        ),
        link(
          'Les meir om målet på digdir.no',
          'https://www.digdir.no/digdir/vi-leder-i-ansvarlig-og-innovativ-bruk-av-data-og-kunstig-intelligens/7313',
        ),
      ),
    },
    {
      title: 'Vi sikrar trygg tilgang til digitale tenester for alle',
      summary: 'Sikrar tilgang til digitale tenester for alle gjennom innføring av digital identitets-lommebok og fullmaktsløsninger for de som ikkje kan eller vil bruke eID.',
      details: paragraphs(
        bullets(
          'Sikrar tilgang til digitale tenester for alle gjennom innføring av digital identitets-lommebok og fullmaktsløsninger for de som ikkje kan eller vil bruke eID.',
          'Legger til rette for at offentleg og privat sektor innoverer og hentar ut gevinstar av nye moglegheiter for datadeling i økosystemet for digitale lommebøker.',
          'Samordnar arbeidet med digital identitet gjennom implementering av eIDAS 2.0 og ivaretakast av norske interesser opp mot EU.',
        ),
        link(
          'Les meir om målet på digdir.no',
          'https://www.digdir.no/digdir/vi-sikrer-trygg-tilgang-til-digitale-tjenester-alle/7314',
        ),
      ),
    },
    {
      title: 'Vi løyser komplekse utfordringar saman og tilpassar oss en verden i rask endring',
      summary: 'Samarbeider tett med næringsliv, frivillig sektor og andre sentrale aktørar.',
      details: paragraphs(
        bullets(
          'Samarbeider tett med næringsliv, frivillig sektor og andre sentrale aktørar.',
          'Tek utgangspunkt i brukarane sine behov og løyser komplekse oppgåver som eitt samla direktorat.',
          'Arbeider datadrive og smidig for å vere meir tilpassingsdyktige og betre rusta til å møte nye utfordringar.',
          'Legg vekt på tidleg utprøving og læring for å utvikle gode løysingar.',
          'Er ein attraktiv arbeidsplass der tilsette trivst, utviklar seg og byggjer kompetanse.',
        ),
        link(
          'Les meir om målet på digdir.no',
          'https://www.digdir.no/digdir/vi-loser-komplekse-utfordringer-sammen-og-tilpasser-oss-en-verden-i-rask-endring/7315',
        ),
      ),
    },
  ],
  plan: {
    title: 'Virksomhetsplan',
    text: 'Virksomhetsplanen, inkl. budsjettfordeling beskriver overordnede mål og rammer for virksomheten, hovedprioriteringer og føringer, intern budsjettfordeling, samt drifts- og utviklingsoppgaver. OKR på avdelingsnivå inkluderes i virksomhetsplan.',
  },
  values: [
    {
      name: 'Påliteleg',
      text: 'Vi er til å stole på, tek ansvar for heilheta og leverer kvalitet. Vi fremmer samarbeid, sikrar gjenbruk og tenkjer langsiktig.',
    },
    {
      name: 'Inkluderande',
      text: 'Vi jobbar brukerretta, tek utgangspunkt i behova til brukargruppene våre og tek hensyn til ulike perspektiv. Alle skal kunne finne, forstå og løyse brukaroppgåvene sine.',
    },
    {
      name: 'Uredd',
      text: 'Vi er framtidsretta, vågar å utfordre, og har leiarar som stolar på dei som er nærast arbeidet. Vi utforskar og utviklar oss løpande gjennom innsikt, innovasjon og ærleg, open deling.',
    },
  ],
  audiences: paragraphs(
    bullets('Offentleg sektor', 'Innbyggarar', 'Næringslivet', 'Frivillig sektor', 'Interne'),
    'Vi jobbar brukerretta, tek utgangspunkt i behova til brukargruppene våre og tek hensyn til ulike perspektiv.',
  ),
  roles: bullets(
    'Ledestjerne for digitalisering i offentleg sektor',
    'Pådrivar for digital samhandling og innovasjon',
    'Forvaltar av Norges digitale grunnmur',
    'Forkjempar for digital inkludering',
  ),
}

// The front page (3.15), with the prototype's texts and the ilag 2.0
// design's three entrances. The changes in ilag (FS-06) are markdown files in
// the frontend (ADR-0011), not seed data.
export const frontPage = {
  eyebrow: 'Rammeverk for team og leveranser',
  title: 'Slik jobber vi sammen i Digdir',
  intro:
    'ilag er vår felles måte å jobbe sammen på – der vi bygger tillit, deler ansvar og drar i samme retning som ett lag.',
  entries: [
    {
      title: 'Se organisasjonen',
      text: 'Ny i Digdir? Start med hvordan Digdir er organisert.',
      href: '/organisering/linjeorganisasjon',
      icon: 'Buildings3' as const,
    },
    {
      title: 'Start veiviseren',
      text: 'Skal du etablere et team? Veiviseren foreslår arbeidsform, mandatkrav og roller.',
      href: '/verktoy/veiviser',
      icon: 'Compass' as const,
    },
    {
      title: 'Finn teamet ditt',
      text: 'Se alle team i Digdir og hva de jobber med.',
      href: '/organisering/team',
      icon: 'PersonGroup' as const,
    },
  ],
}

// The page about porteføljestyring (PS-01). Made up, except that the top
// management group is the porteføljestyre (3.14).
export const portfolioManagement = {
  text: `Porteføljestyring handler om å prioritere tiltak og fordele ressurser på tvers av Digdir.

## Hvem beslutter

Toppledergruppen er Digdirs porteføljestyre, og beslutter **strategisk retning** og prioriteringer.

## Tre nivåer

Porteføljestyringen skjer på tre nivåer. Hvert nivå prioriterer innenfor rammene fra nivået over, og porteføljekontoret støtter alle nivåene.`,
  model: {
    level1: {
      level: 'Strategisk nivå',
      prioritizes: 'retning',
      title: 'Porteføljestyret',
      points: `Prioriterer samlet innsats og fastsetter overordnede rammer
Sikrer en rød tråd fra føringer fra DFD og målbildet til faktisk ressursbruk
Vedtar prioriterte områder og større tiltak på tvers, og ser utforsking, nyutvikling og drift og forvaltning i sammenheng
Beslutter vesentlige nedprioriteringer, utsettelser og stans`,
    },
    level2: {
      level: 'Taktisk nivå',
      prioritizes: 'ressurser',
      title: 'Linjeorganisasjonen og Porteføljeforum',
      points: `Omsetter porteføljestyrets føringer til gjennomførbare planer
Fordeler kapasitet og avklarer rekkefølge, avhengigheter og finansiering innenfor rammene
Beslutter tiltak innenfor fullmakt og kvalitetssikrer beslutningsgrunnlag til Porteføljestyret
Linjen stiller ressurser, og innsatsområder og programmer samordner arbeid på tvers`,
    },
    level3: {
      level: 'Operativt nivå',
      prioritizes: 'oppgaver',
      title: '[Team](/organisering/team) og medarbeidere',
      points: `Planlegger og gjennomfører utforsking, nyutvikling og drift og forvaltning innenfor mandatet
Prioriterer egen backlogg, ut fra [prinsippene](/styring/prinsipper)
Følger opp resultater, kvalitet og gevinster
Deler læring, innsikt og resultater oppover`,
    },
    support: {
      label: 'Støtte på tvers av alle nivåer',
      title: 'Porteføljekontoret',
      points: `Felles oversikt
Analyser
Beslutningsgrunnlag
Oppfølging av vedtak
Prosessansvar for porteføljestyring`,
    },
  },
  links: [
    {
      label: 'Styringsfundamentet',
      href: '/styring/styringsfundament',
      description: 'Visjonen, målbildet og verdiene som prioriteringene bygger på.',
    },
    {
      label: 'Prosjektveiviseren',
      href: 'https://prosjektveiviseren.digdir.no',
      description: 'Digdirs anbefalte modell for å gjennomføre digitaliseringsprosjekter.',
    },
    { label: 'Begreper', href: '/verktoy/begreper' },
  ],
}

// The statements about ilag (NF-14). Placeholders that say so, since the real
// texts must come from those responsible for them.
export const privacyStatement = {
  text: `Dette er en **eksempeltekst**, ikke ilags personvernerklæring.

## Hvilke opplysninger vi behandler

- Navn, tittel og enhet
- Team og roller

## Kontakt

Les mer om personvern hos [Datatilsynet](https://www.datatilsynet.no).`,
}

export const accessibilityStatement = {
  text: `Dette er en **eksempeltekst**, ikke ilags tilgjengelighetserklæring.

## Kjente feil og mangler

- Her står det som ikke oppfyller kravene, og når det blir rettet.

## Kontakt

Les mer om kravene hos [Tilsynet for universell utforming av ikt](https://www.uutilsynet.no).`,
}

// The page about innsatsområder. The text (IO-07) is shortened from the
// prototype; the areas (IO-01) are made up. `responsible` is an employee number.
export const focusAreas = {
  intro: 'Et innsatsområde samler mål, virkemidler og prioriteringer når flere team og fagmiljøer må dra i samme retning.',
  textBeforeFigure: `## Hva er et innsatsområde?

Et innsatsområde er et prioritert strategisk område som porteføljestyret oppretter. Team fra ulike divisjoner bidrar på tvers mot én felles effekt.`,
  text: `## Når oppretter vi et innsatsområde?

- **Dokumentert behov og målbar effekt:** det finnes et dokumentert brukerbehov, og effekten kan følges opp over tid.
- **Felles prioritering:** dagens linjestyring og samarbeid er ikke nok til at flere team prioriterer i samme retning.
- **Strategisk forankring:** Digdir har et strategisk viktig ansvar for å løse behovet.
- **Flere team og virkemidler:** team som vanligvis ikke jobber tett sammen, må bruke flere virkemidler samtidig.

## Hvem leder et innsatsområde?

Hvert innsatsområde ledes av en områdeansvarlig, som setter retningen for utviklingsarbeidet. Teamene bestemmer hvordan oppgavene skal løses, og eier leveransene.`,
  areas: [
    {
      name: 'Eksempel: Enklere innlogging',
      purpose: 'Innbyggere skal kunne logge inn på offentlige tjenester uten å måtte be om hjelp.',
      goals: '- Færre avbrutte innlogginger\n- Færre henvendelser til brukerstøtte',
      responsible: '1009',
    },
    {
      name: 'Eksempel: Deling av data',
      purpose: 'Offentlige virksomheter skal kunne gjenbruke opplysninger i stedet for å spørre på nytt.',
      goals: '- Flere datasett er beskrevet og tilgjengelige\n- Flere virksomheter gjenbruker data',
      responsible: '1014',
    },
  ],
}

// The pages' entries (NF-15), with the intros of the pages that list a collection
// (NF-06), and content owners on some. `contentOwner` is an employee number.
export const pages = [
  {
    key: 'prinsipper',
    contentOwner: '1009',
    intro:
      'Grunnleggende prinsipper vi etterstreber å leve etter i hverdagen – når vi leder og når vi jobber sammen for å levere.',
  },
  {
    key: 'team',
    intro:
      'Alle team og grupperinger i Digdir, hva de leverer og hvorfor de finnes. Team registrerer og vedlikeholder informasjonen selv.',
  },
  {
    key: 'teamtyper',
    intro:
      'Dette er arbeidsformene for team og nettverk i Digdir. Teamtypen avgjør hvilke krav som gjelder for mandat, roller og verktøy.',
  },
  {
    key: 'linjeorganisasjon',
    intro:
      'Bestemme hvilke fagmiljøer og ressurser Digdir trenger, og hvordan vi skal utvikle og forvalte dem.',
  },
  {
    key: 'roller',
    intro:
      'Rollene er beskrevet etter RAMO: rolle, ansvar, myndighet og oppgaver. Når rammene er klare, blir det lettere å samarbeide og enklere å ta gode beslutninger.',
  },
  {
    key: 'folk',
    intro:
      'Alle ansatte i Digdir, med enhet i linjen og teamene de er med i.',
  },
  {
    key: 'verktoykasse',
    contentOwner: '1014',
    intro:
      'Anbefalte metoder, maler og verktøy. Noe må du forholde deg til, men i det store handler det om å velge verktøyet som passer formålet.',
  },
  {
    key: 'begreper',
    intro:
      'Målet er ikke at alle skal bruke identisk språk, men at vi har et felles referansepunkt for hva vi legger i de viktigste begrepene.',
  },
  {
    key: 'veiviser',
    intro:
      'Spørsmål som hjelper deg å finne riktig arbeidsform, og riktig teamtype hvis det er et team du trenger. Valget avgjør hvilke prinsipper, roller og verktøy som anbefales videre.',
  },
  { key: 'portefolje', contentOwner: '1009' },
] as const
