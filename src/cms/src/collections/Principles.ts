import type { CollectionConfig } from 'payload'

import { sharedContentAccess } from '../access/isEditor'
import { hiddenUnlessSharedContentEditor } from '../access/adminMenu'
import { collectionGroups } from './groups'

// The areas a principle belongs to (PR-02). For now a fixed list, like the
// tool types, which developers add to. PR-06, letting users define the areas,
// isn't built yet. The value is stored and stays the same
// if the label changes.
export const PRINCIPLE_AREAS = [
  { value: 'felles', label: 'Alle i Digdir' },
  { value: 'team', label: 'Team' },
  { value: 'ledelse', label: 'Ledelse' },
  { value: 'arkitektur', label: 'Arkitektur' },
] as const

// Digdir's principles (PR-01, Vedlegg 6): the basic rules for how we organise
// and follow up teams. Administrators and redaktører maintain them; everyone signed in reads
// them. A team's, unit's or project's own principles (PR-04, PR-05) come later.
export const Principles: CollectionConfig = {
  slug: 'prinsipper',
  dbName: 'principles',
  trash: true, // With the rules in trash/plugin.ts (ADR-0018).
  labels: {
    singular: 'Prinsipp',
    plural: 'Prinsipper',
  },
  typescript: {
    interface: 'Principle',
  },
  admin: {
    group: collectionGroups.subjectContent,
    hidden: hiddenUnlessSharedContentEditor,
    useAsTitle: 'title',
    defaultColumns: ['number', 'title', 'area'],
  },
  access: sharedContentAccess,
  // Area by area, in the order of PRINCIPLE_AREAS, then by number.
  defaultSort: ['area', 'number'],
  // Numbered within the area: the site shows 1, 2 … for Alle i Digdir and
  // T1, L1, A1 … for the others.
  indexes: [{ fields: ['area', 'number'], unique: true }],
  fields: [
    {
      // The principle's number within its area, which also orders the list.
      name: 'number',
      label: 'Nummer',
      type: 'number',
      required: true,
      min: 1,
      admin: {
        step: 1,
        description:
          'Nummeret innenfor området. Prinsipper for Alle i Digdir vises som 1, 2 …, de andre med forbokstaven foran, som T1 og L1.',
      },
    },
    {
      name: 'title',
      label: 'Tittel',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      // PR-02.
      name: 'area',
      label: 'Område',
      type: 'select',
      required: true,
      options: [...PRINCIPLE_AREAS],
    },
    {
      name: 'description',
      label: 'Beskrivelse',
      type: 'textarea',
      required: true,
      admin: {
        description: 'Hva prinsippet innebærer. Avsnitt skilles med en tom linje.',
      },
    },
  ],
}
