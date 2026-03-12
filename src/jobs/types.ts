// ─── Job Types ────────────────────────────────────────────────────────────────
//
// These are the core data shapes that flow through the entire system.
// Keeping types in one place makes it easy to reason about state transitions.

export type JobStatus = 'pending' | 'running' | 'done' | 'failed';

export interface JobOptions {
  retries?: number;   // How many times to retry on failure (default: 2)
  timeout?: number;   // Max ms to wait for a response (default: 10000)
}

export interface JobResult {
  statusCode: number;
  html: string;
  headers: Record<string, string>;
  proxyUsed: string;    // useful for debugging which proxy succeeded
  attempts: number;     // how many attempts it took
}

// This is what the POST /scrape body should look like
export interface CreateJobRequest {
  url: string;
  options?: JobOptions;
}

// Internal job object — everything we track about a job's lifecycle
export interface Job {
  id: string;
  url: string;
  options: Required<JobOptions>; // always has defaults filled in
  status: JobStatus;
  result?: JobResult;
  error?: string;
  createdAt: Date;
  startedAt?: Date;
  finishedAt?: Date;
}

// What GET /jobs/:id returns to the caller
export interface JobResponse {
  jobId: string;
  status: JobStatus;
  result?: JobResult;
  error?: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}
