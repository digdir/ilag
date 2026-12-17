import type { APIRoute } from 'astro'

import { isSearchKind, search } from '../lib/cms/search'

// The hits for the search in the header (FS-01), as JSON. The middleware
// keeps it to those logged in, and the CMS answers as the visitor. `type`
// keeps it to one type, such as `personer` for picking a person.
export const GET: APIRoute = async ({ url, request }) => {
  const type = url.searchParams.get('type')
  const hits = await search(url.searchParams.get('q') ?? '', request.headers.get('cookie'), {
    type: isSearchKind(type) ? type : undefined,
  })
  return Response.json(hits, { headers: { 'Cache-Control': 'private, no-store' } })
}
