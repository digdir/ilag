// Links written by hand, such as a change's link (FS-06). The same rule as the
// CMS's isSiteLink in src/cms/src/utils/links.ts.

/**
 * Whether a value is a link a page in ilag may point to: a path on our own
 * site, such as «/verktoy/veiviser», or an absolute http(s) link. A path that
 * starts with `//` is a link to another host, so it doesn't count as ours.
 */
export const isSiteLink = (value: string): boolean => {
  if (value.startsWith('/')) return !value.startsWith('//')
  try {
    const { protocol, hostname } = new URL(value)
    return (protocol === 'https:' || protocol === 'http:') && hostname.includes('.')
  } catch {
    return false
  }
}
