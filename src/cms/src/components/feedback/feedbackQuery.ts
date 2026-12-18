import type { Payload, TypedUser, Where } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { FEEDBACK_CATEGORIES, type FeedbackCategory } from '@/collections/Feedback'

// Links and counts for the Tilbakemeldinger overview in the admin panel.

export type StatusFilter = 'open' | 'rettet' | 'avvist' | 'all'

export const OPEN_STATUSES = ['ny', 'under-arbeid'] as const

// The columns that suit each category in the list.
const ERROR_COLUMNS = ['text', 'status', 'page', 'team', 'unit', 'createdAt']
export const CATEGORY_COLUMNS: Record<FeedbackCategory, string[]> = {
  faktafeil: ERROR_COLUMNS,
  utdatert: ERROR_COLUMNS,
  uklart: ERROR_COLUMNS,
  mangler: ERROR_COLUMNS,
  annet: ERROR_COLUMNS,
  medlemskap: ['text', 'status', 'team', 'reporter', 'createdAt'],
  'nytt-team': ['newTeam.name', 'newTeam.owner', 'status', 'reporter', 'createdAt'],
  'nytt-verktoy': ['newTool.name', 'newTool.toolType', 'status', 'reporter', 'createdAt'],
}
const ALL_COLUMNS = ['text', 'category', 'status', 'team', 'unit', 'createdAt']

export const isCategory = (value: unknown): value is FeedbackCategory =>
  FEEDBACK_CATEGORIES.some((c) => c.value === value)

// The list of one category, or of all feedback, with the given statuses. It
// always has a `where`, which is how the list view tells it from the overview,
// and always its own columns, since Payload keeps the last ones as the user's.
export function feedbackListURL(
  adminRoute: string,
  { category, status = 'open' }: { category?: FeedbackCategory; status?: StatusFilter },
) {
  const params = new URLSearchParams()
  if (category) params.set('where[category][equals]', category)
  if (status === 'open') OPEN_STATUSES.forEach((s, i) => params.set(`where[status][in][${i}]`, s))
  else if (status !== 'all') params.set('where[status][equals]', status)
  else if (!category) params.set('where[status][exists]', 'true')
  params.set('columns', JSON.stringify(category ? CATEGORY_COLUMNS[category] : ALL_COLUMNS))
  return `${feedbackOverviewURL(adminRoute)}?${params}`
}

export const feedbackOverviewURL = (adminRoute: string) =>
  formatAdminURL({ adminRoute, path: '/collections/tilbakemeldinger' })

type SearchParams = Record<string, string | string[] | undefined> | undefined

// The overview shows when the list has no filter or search of its own.
export const showsOverview = (searchParams: SearchParams) =>
  !Object.keys(searchParams ?? {}).some((key) => key.startsWith('where') || key === 'search')

export function categoryOf(searchParams: SearchParams): FeedbackCategory | undefined {
  const value = searchParams?.['where[category][equals]']
  return isCategory(value) ? value : undefined
}

export function statusFilterOf(searchParams: SearchParams): StatusFilter | undefined {
  const keys = Object.keys(searchParams ?? {}).filter((key) => key.startsWith('where[status]'))
  if (!keys.length) return 'all'
  const equals = searchParams?.['where[status][equals]']
  if (keys.length === 1 && (equals === 'rettet' || equals === 'avvist')) return equals
  const inList = keys
    .filter((key) => key.startsWith('where[status][in]'))
    .map((key) => searchParams?.[key])
    .sort()
  if (keys.length === OPEN_STATUSES.length && inList.join() === [...OPEN_STATUSES].sort().join()) return 'open'
  return undefined
}

export interface CategoryCount {
  category: FeedbackCategory
  label: string
  new: number
  inProgress: number
  total: number
}

// The feedback the user may read (TB-02), counted by category, in the order of
// FEEDBACK_CATEGORIES. Categories without any feedback are left out.
export async function countFeedback(payload: Payload, user: TypedUser, where?: Where): Promise<CategoryCount[]> {
  const { docs } = await payload.find({
    collection: 'tilbakemeldinger',
    select: { category: true, status: true },
    where,
    depth: 0,
    pagination: false,
    overrideAccess: false,
    user,
  })
  return FEEDBACK_CATEGORIES.map(({ value, label }) => {
    const inCategory = docs.filter((doc) => doc.category === value)
    return {
      category: value,
      label,
      new: inCategory.filter((doc) => doc.status === 'ny').length,
      inProgress: inCategory.filter((doc) => doc.status === 'under-arbeid').length,
      total: inCategory.length,
    }
  }).filter((count) => count.total > 0)
}
