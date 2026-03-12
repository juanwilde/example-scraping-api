import pLimit from 'p-limit'
import { Job } from '../jobs/types'
import { jobStore } from '../jobs/store'
import { fetchWithRetry } from './scraper'

// ─── Job Queue ────────────────────────────────────────────────────────────────
//
// This is the heart of the system. It controls how many jobs run at once
// and dispatches each job to the scraper.
//
// Key concept — why do we need a concurrency limit?
//   Without it, 1000 simultaneous jobs would open 1000 TCP connections,
//   exhaust file descriptors, thrash the proxy pool, and likely crash the process.
//   p-limit gives us a simple semaphore: at most MAX_CONCURRENT jobs run at once.
//   The rest wait in the internal queue until a slot opens.
//
// Interview talking point: p-limit is essentially a counting semaphore.
// If you had to implement it yourself, you'd track `running` count and use
// a queue of resolve callbacks to wake up waiting tasks.

const MAX_CONCURRENT = 5
const limit = pLimit(MAX_CONCURRENT)

export class JobQueue {
  // Enqueue a job for processing. Returns immediately — the job runs in the background.
  // The caller can poll GET /jobs/:id to check status.
  enqueue(job: Job): void {
    // limit() wraps the async work — if there are already MAX_CONCURRENT running,
    // this promise won't start until a slot frees up.
    limit(() => this.process(job)).catch((err) => {
      // This catch handles unexpected errors that slipped through processJob.
      // Normally processJob catches everything itself and writes to the store.
      console.error(`[Queue] Unhandled error for job ${job.id}:`, err)
      jobStore.markFailed(job.id, 'internal queue error')
    })
  }

  // Returns how many slots are currently occupied
  get activeCount(): number {
    return limit.activeCount
  }

  // Returns how many jobs are waiting for a slot
  get pendingCount(): number {
    return limit.pendingCount
  }

  private async process(job: Job): Promise<void> {
    console.log(`[Queue] Starting job ${job.id} — url: ${job.url}`)
    jobStore.markRunning(job.id)

    try {
      const result = await fetchWithRetry(
        job.url,
        { timeout: job.options.timeout },
        job.options.retries,
      )

      jobStore.markDone(job.id, result)
      console.log(
        `[Queue] Job ${job.id} done — status ${result.statusCode}, ${result.attempts} attempt(s)`,
      )
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      jobStore.markFailed(job.id, message)
      console.error(`[Queue] Job ${job.id} failed — ${message}`)
    }
  }
}

// Singleton queue — shared across the app
export const jobQueue = new JobQueue()
