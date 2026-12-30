// The groups the collections are listed under in the admin panel's navigation.
// Payload shows the groups in the order their first collection appears in
// `collections` in payload.config.ts, so keep that list in this order.
// Tilbakemeldinger has a group of its own above them (components/feedback/FeedbackNav.tsx).
export const collectionGroups = {
  pageTexts: 'Sidetekster',
  subjectContent: 'Faginnhold',
  teamAndOrganisation: 'Team og organisasjon',
  system: 'System',
} as const
