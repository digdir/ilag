/**
 * Whether a relationship is the document. It is only an ID when the visitor
 * may not see the document, and null when the document is in the trash
 * (ADR-0018), which the generated types don't say.
 */
export const isPopulated = <T extends object>(value: T | number | null | undefined): value is T =>
  typeof value === 'object' && value !== null
