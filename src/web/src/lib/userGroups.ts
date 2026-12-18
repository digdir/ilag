import type { UserGroup } from '../types/team'

// The user groups (TO-14) by their stored value, in the styringsfundament's
// order. The same values as USER_GROUPS in the CMS (collections/Teams.ts).
export const USER_GROUP_LABELS: Record<UserGroup, string> = {
  'offentleg-sektor': 'Offentleg sektor',
  innbyggarar: 'Innbyggarar',
  naeringslivet: 'Næringslivet',
  'frivillig-sektor': 'Frivillig sektor',
  interne: 'Interne',
}

export const isUserGroup = (value: string): value is UserGroup => Object.hasOwn(USER_GROUP_LABELS, value)

/** The user groups as chips or filter options, in their order. */
export const userGroupOptions = Object.entries(USER_GROUP_LABELS).map(([value, label]) => ({ value, label }))
