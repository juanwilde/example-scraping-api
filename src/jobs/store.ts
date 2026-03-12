import { Job, JobResult } from './types'

// ─── Job Store ────────────────────────────────────────────────────────────────
//
// Simple in-memory store for all jobs. In production this would be Redis or
// a database, but for the interview a Map is perfectly valid — it shows you
// understand the abstraction even if the backing store is simple.
//
// Key insight: wrap it in a class so the backing store can be swapped later
// without touching any other code.

export class JobStore {
  private jobs: Map<string, Job> = new Map()

  set(job: Job): void {
    this.jobs.set(job.id, job)
  }

  get(id: string): Job | undefined {
    return this.jobs.get(id)
  }

  // Transition a job to "running" state
  markRunning(id: string): void {
    const job = this.getOrThrow(id)
    job.status = 'running'
    job.startedAt = new Date()
  }

  // Transition a job to "done" state with its result
  markDone(id: string, result: JobResult): void {
    const job = this.getOrThrow(id)
    job.status = 'done'
    job.result = result
    job.finishedAt = new Date()
  }

  // Transition a job to "failed" state with an error message
  markFailed(id: string, error: string): void {
    const job = this.getOrThrow(id)
    job.status = 'failed'
    job.error = error
    job.finishedAt = new Date()
  }

  all(): Job[] {
    return Array.from(this.jobs.values())
  }

  private getOrThrow(id: string): Job {
    const job = this.jobs.get(id)
    if (!job) throw new Error(`Job ${id} not found in store`)
    return job
  }
}

// Singleton — shared across the whole app
export const jobStore = new JobStore()
