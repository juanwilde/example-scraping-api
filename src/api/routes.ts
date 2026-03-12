import { Request, Response, Router } from 'express'
import { randomUUID } from 'crypto'
import { CreateJobRequest, Job, JobResponse } from '../jobs/types'
import { jobStore } from '../jobs/store'
import { jobQueue } from '../queue/queue'
import { proxyPool } from '../proxy/pool'

// ─── API Router ───────────────────────────────────────────────────────────────

export const router = Router()

// ── POST /scrape ──────────────────────────────────────────────────────────────
// Submit a new scraping job. Returns immediately with a jobId.
// The job is processed asynchronously — poll GET /jobs/:id for results.
router.post('/scrape', (req: Request, res: Response) => {
  const body = req.body as CreateJobRequest

  // Basic validation
  if (!body?.url || typeof body.url !== 'string') {
    res.status(400).json({ error: 'url is required and must be a string' })
    return
  }

  // Validate URL format
  try {
    new URL(body.url)
  } catch {
    res.status(400).json({ error: 'url is not a valid URL' })
    return
  }

  // Build the job with defaults filled in
  const job: Job = {
    id: randomUUID(),
    url: body.url,
    options: {
      retries: body.options?.retries ?? 2,
      timeout: body.options?.timeout ?? 10_000,
    },
    status: 'pending',
    createdAt: new Date(),
  }

  // Persist and enqueue (non-blocking)
  jobStore.set(job)
  jobQueue.enqueue(job)

  res.status(202).json({ jobId: job.id })
})

// ── GET /jobs/:id ─────────────────────────────────────────────────────────────
// Poll this endpoint to check job status and retrieve the result when done.
router.get('/jobs/:id', (req: Request, res: Response) => {
  const jobId = req.params['id'] as string
  const job = jobStore.get(jobId)

  if (!job) {
    res.status(404).json({ error: `Job ${jobId} not found` })
    return
  }

  const response: JobResponse = {
    jobId: job.id,
    status: job.status,
    result: job.result,
    error: job.error,
    createdAt: job.createdAt.toISOString(),
    startedAt: job.startedAt?.toISOString(),
    finishedAt: job.finishedAt?.toISOString(),
  }

  res.json(response)
})

// ── GET /queue/stats ──────────────────────────────────────────────────────────
// Operational endpoint: see queue health and proxy pool status.
// In production this feeds a monitoring dashboard (Grafana, Datadog, etc.)
router.get('/queue/stats', (_req: Request, res: Response) => {
  const jobs = jobStore.all()

  const counts = {
    pending: jobs.filter((j) => j.status === 'pending').length,
    running: jobs.filter((j) => j.status === 'running').length,
    done: jobs.filter((j) => j.status === 'done').length,
    failed: jobs.filter((j) => j.status === 'failed').length,
  }

  res.json({
    queue: {
      active: jobQueue.activeCount,
      waiting: jobQueue.pendingCount,
      maxConcurrent: 5,
    },
    jobs: counts,
    proxies: proxyPool.getStats(),
  })
})

// ── GET /health ───────────────────────────────────────────────────────────────
router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})
