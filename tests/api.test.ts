import request from 'supertest'
import express from 'express'
import { router } from '../src/api/routes'

// ─── API Integration Tests ────────────────────────────────────────────────────
//
// We test the HTTP layer independently of the real scraper by mocking
// the fetchWithRetry function. This keeps tests fast and deterministic —
// they don't hit the real internet.

jest.mock('../src/queue/scraper', () => ({
  fetchWithRetry: jest.fn().mockResolvedValue({
    statusCode: 200,
    html: '<html><body>Hello</body></html>',
    headers: { 'content-type': 'text/html' },
    proxyUsed: 'http://proxy-1:8080',
    attempts: 1,
  }),
}))

// Build a fresh express app for each test suite
const app = express()
app.use(express.json())
app.use('/api/v1', router)

describe('POST /api/v1/scrape', () => {
  it('returns 202 with a jobId for a valid URL', async () => {
    const res = await request(app)
      .post('/api/v1/scrape')
      .send({ url: 'https://example.com' })

    expect(res.status).toBe(202)
    expect(res.body.jobId).toBeDefined()
    expect(typeof res.body.jobId).toBe('string')
  })

  it('returns 400 when url is missing', async () => {
    const res = await request(app)
      .post('/api/v1/scrape')
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/url is required/)
  })

  it('returns 400 for an invalid URL', async () => {
    const res = await request(app)
      .post('/api/v1/scrape')
      .send({ url: 'not-a-url' })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/not a valid URL/)
  })

  it('accepts custom retry and timeout options', async () => {
    const res = await request(app)
      .post('/api/v1/scrape')
      .send({ url: 'https://example.com', options: { retries: 5, timeout: 5000 } })

    expect(res.status).toBe(202)
  })
})

describe('GET /api/v1/jobs/:id', () => {
  it('returns the job after submission', async () => {
    // Submit a job first
    const post = await request(app)
      .post('/api/v1/scrape')
      .send({ url: 'https://example.com' })

    const { jobId } = post.body

    // Poll immediately — may be pending or already done since mock is instant
    const res = await request(app).get(`/api/v1/jobs/${jobId}`)

    expect(res.status).toBe(200)
    expect(res.body.jobId).toBe(jobId)
    expect(['pending', 'running', 'done']).toContain(res.body.status)
  })

  it('returns 404 for an unknown job id', async () => {
    const res = await request(app).get('/api/v1/jobs/nonexistent-id')
    expect(res.status).toBe(404)
    expect(res.body.error).toMatch(/not found/)
  })
})

describe('GET /api/v1/queue/stats', () => {
  it('returns queue and proxy stats', async () => {
    const res = await request(app).get('/api/v1/queue/stats')

    expect(res.status).toBe(200)
    expect(res.body.queue).toBeDefined()
    expect(res.body.queue.maxConcurrent).toBe(5)
    expect(res.body.proxies).toBeInstanceOf(Array)
  })
})

describe('GET /api/v1/health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/api/v1/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
  })
})
