import { JobStore } from '../src/jobs/store'
import { Job } from '../src/jobs/types'

// ─── JobStore Tests ───────────────────────────────────────────────────────────

const makeJob = (overrides: Partial<Job> = {}): Job => ({
  id: 'test-id-1',
  url: 'https://example.com',
  options: { retries: 2, timeout: 10000 },
  status: 'pending',
  createdAt: new Date(),
  ...overrides,
})

describe('JobStore', () => {
  let store: JobStore

  beforeEach(() => {
    store = new JobStore()
  })

  it('stores and retrieves a job', () => {
    const job = makeJob()
    store.set(job)
    expect(store.get('test-id-1')).toEqual(job)
  })

  it('returns undefined for unknown job id', () => {
    expect(store.get('nonexistent')).toBeUndefined()
  })

  describe('markRunning()', () => {
    it('transitions status to running and sets startedAt', () => {
      store.set(makeJob())
      store.markRunning('test-id-1')

      const job = store.get('test-id-1')!
      expect(job.status).toBe('running')
      expect(job.startedAt).toBeInstanceOf(Date)
    })
  })

  describe('markDone()', () => {
    it('transitions status to done and stores result', () => {
      store.set(makeJob())
      store.markRunning('test-id-1')
      store.markDone('test-id-1', {
        statusCode: 200,
        html: '<html>ok</html>',
        headers: { 'content-type': 'text/html' },
        proxyUsed: 'http://proxy-1:8080',
        attempts: 1,
      })

      const job = store.get('test-id-1')!
      expect(job.status).toBe('done')
      expect(job.result?.statusCode).toBe(200)
      expect(job.finishedAt).toBeInstanceOf(Date)
    })
  })

  describe('markFailed()', () => {
    it('transitions status to failed with error message', () => {
      store.set(makeJob())
      store.markFailed('test-id-1', 'timeout after 10000ms')

      const job = store.get('test-id-1')!
      expect(job.status).toBe('failed')
      expect(job.error).toBe('timeout after 10000ms')
      expect(job.finishedAt).toBeInstanceOf(Date)
    })
  })

  it('lists all jobs', () => {
    store.set(makeJob({ id: 'a' }))
    store.set(makeJob({ id: 'b' }))
    expect(store.all()).toHaveLength(2)
  })
})
