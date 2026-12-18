import { authHeaders, sdk, type Mandate, type Team, type Unit } from '@ilag/shared'

import type { MandateDraftView, MandateField, MandateSection, MandateView } from '../../types/mandate'

// A team's or a unit's mandate (TO-04, LO-02): the approved version, from the
// `mandate` join on Team and Unit, and the latest draft (TO-19), from the
// mandate's versions. Both are read as the visitor, so the CMS decides: the
// approved version for everyone, the draft for those who edit the mandate,
// and for everyone when it is shown (`publishDraft`, ADR-0013).

/** The template's fields, in its order, with the labels the admin panel uses (Mandates.ts in the CMS). */
export const MANDATE_FIELDS: { name: MandateField['name']; label: string }[] = [
  { name: 'problem', label: 'Hva skal vi løse?' },
  { name: 'outcomes', label: 'Hva skal vi oppnå?' },
  { name: 'expectations', label: 'Hva forventes av oss?' },
  { name: 'collaboration', label: 'Hvordan samarbeider vi med andre?' },
]

/** Whose mandate: a team's or a unit's ID. */
export type MandateOwner = { team: number } | { unit: number }

/**
 * The latest version of the owner's mandate, if it is a draft the visitor may
 * see, or null. An approved latest version means there is no draft.
 */
export async function getMandateDraft(owner: MandateOwner, cookie: string | null): Promise<Mandate | null> {
  const [field, id] = 'team' in owner ? ['version.team', owner.team] : ['version.unit', owner.unit]
  const { docs } = await sdk.findVersions(
    {
      collection: 'mandater',
      where: { [field]: { equals: id }, latest: { equals: true }, 'version._status': { equals: 'draft' } },
      depth: 0,
      limit: 1,
    },
    { headers: authHeaders(cookie) },
  )
  const latest = docs?.[0]
  return latest?.version ? { ...latest.version, updatedAt: latest.updatedAt } : null
}

/**
 * The mandate section from a team's or unit's join and the latest draft. The
 * join brings an editor the mandate even when it has never been approved; the
 * draft comes from the versions instead, where it is up to date.
 */
export function mandateFrom(join: Team['mandate'] | Unit['mandate'], draft: Mandate | null = null): MandateSection {
  const joined = join?.docs?.find((d): d is Mandate => typeof d === 'object')
  return {
    current: joined?._status === 'published' ? toMandate(joined) : null,
    draft: draft ? toDraft(draft) : null,
  }
}

export function toMandate(mandate: Mandate): MandateView {
  const fields = MANDATE_FIELDS.map(({ name, label }) => {
    const text = mandate[name]?.trim()
    return { name, label, text: text || null }
  })
  return {
    status: mandate.status ?? (mandate._status === 'published' ? 'current' : 'draft'),
    approvedAt: mandate.approvedAt ?? null,
    fields,
    missing: fields.filter((f) => !f.text).map((f) => f.label),
  }
}

const toDraft = (mandate: Mandate): MandateDraftView => ({
  ...toMandate(mandate),
  status: 'draft',
  approvedAt: null,
  updatedAt: mandate.updatedAt,
  shown: mandate.publishDraft === true,
})
