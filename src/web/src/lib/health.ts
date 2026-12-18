import { cmsFetch } from '@ilag/shared'

// The same format as ki.norge.no and info.altinn.no, ASP.NET's health checks,
// so one monitoring rule on `status` works for all of them. The answer is
// public: never put addresses, versions or error messages in it.
type HealthEntry = {
  status: 'Healthy' | 'Unhealthy'
  duration: string
  tags: string[]
}

export type HealthReport = {
  status: 'Healthy' | 'Unhealthy'
  totalDuration: string
  entries: { cms: HealthEntry }
}

const TIMEOUT_MS = 3_000
const REUSE_MS = 15_000

/** Milliseconds, below a minute, as a .NET TimeSpan: 95 is 00:00:00.0950000. */
const timeSpan = (ms: number) => `00:00:${(ms / 1000).toFixed(7).padStart(10, '0')}`

// The CMS's own health check also covers its database.
async function checkHealth(): Promise<HealthReport> {
  const start = performance.now()
  const healthy = await cmsFetch('/health', { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(
    () => true,
    () => false,
  )
  const status = healthy ? 'Healthy' : 'Unhealthy'
  const duration = timeSpan(performance.now() - start)
  return {
    status,
    totalDuration: duration,
    entries: { cms: { status, duration, tags: ['dependencies', 'critical'] } },
  }
}

let latest: { at: number; report: Promise<HealthReport> } | undefined

/**
 * Whether the frontend and the CMS behind it work. Anyone can ask, so a check
 * is shared and reused for a while instead of loading the CMS every time.
 */
export function healthReport(): Promise<HealthReport> {
  if (!latest || Date.now() - latest.at >= REUSE_MS) {
    latest = { at: Date.now(), report: checkHealth() }
  }
  return latest.report
}
