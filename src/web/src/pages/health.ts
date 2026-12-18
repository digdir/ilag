import type { APIRoute } from 'astro'

import { healthReport } from '../lib/health'

// For monitoring, so it is open without a login (see middleware.ts). Astro
// answers HEAD with GET's status and headers.
export const GET: APIRoute = async () => {
  const report = await healthReport()
  return Response.json(report, {
    status: report.status === 'Healthy' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
