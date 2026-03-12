# Scraping API

A scraping job processor API built with Node.js and TypeScript. This service accepts scraping jobs via a REST API, processes them asynchronously through a proxy pool, and returns results when the job completes.

## Features

- **Async Job Processing**: Submit jobs and poll for results
- **Concurrency Control**: Maximum 5 concurrent jobs using semaphore pattern
- **Proxy Rotation**: Round-robin proxy pool with automatic failover
- **Retry Logic**: Exponential backoff with fresh proxy on each retry
- **Proxy Health Tracking**: Disable burned proxies, re-enable after cooldown

## Project Structure

```
src/
├── index.ts              # Express app entry point
├── api/
│   └── routes.ts         # REST endpoints
├── jobs/
│   ├── types.ts          # Job interfaces and types
│   └── store.ts          # In-memory job store
├── queue/
│   ├── queue.ts          # Concurrency-limited job dispatcher
│   └── scraper.ts        # HTTP fetcher with retry + timeout
└── proxy/
    └── pool.ts           # Proxy rotation and failure tracking

tests/
├── api.test.ts           # Integration tests for REST endpoints
├── proxy.test.ts         # Unit tests for ProxyPool
├── store.test.ts         # Unit tests for JobStore
└── scraper.test.ts       # Unit tests for fetch + retry logic
```

## Quick Start

```bash
# Install dependencies
npm install

# Run the server in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Run production build
npm start
```

## API Endpoints

### Submit a Job

```bash
curl -X POST http://localhost:3000/api/v1/scrape \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'
```

Response: `202 Accepted`
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Get Job Status

```bash
curl http://localhost:3000/api/v1/jobs/<jobId>
```

Response: `200 OK`
```json
{
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "done",
  "result": {
    "statusCode": 200,
    "html": "<html>...</html>",
    "headers": { "content-type": "text/html" },
    "proxyUsed": "http://proxy-2:8080",
    "attempts": 1
  },
  "createdAt": "2024-01-01T10:00:00.000Z",
  "startedAt": "2024-01-01T10:00:00.050Z",
  "finishedAt": "2024-01-01T10:00:01.200Z"
}
```

### Queue Stats

```bash
curl http://localhost:3000/api/v1/queue/stats
```

Response: `200 OK`
```json
{
  "queue": {
    "active": 3,
    "waiting": 12,
    "maxConcurrent": 5
  },
  "jobs": {
    "pending": 12,
    "running": 3,
    "done": 847,
    "failed": 5
  },
  "proxies": [
    { "url": "http://proxy-1:8080", "failures": 0, "disabled": false },
    { "url": "http://proxy-2:8080", "failures": 3, "disabled": true }
  ]
}
```

## Job States

| Status    | Meaning                                          |
|-----------|--------------------------------------------------|
| `pending` | Job is waiting for a worker slot                 |
| `running` | A worker is actively fetching the URL            |
| `done`    | Successfully fetched — result is available       |
| `failed`  | All retry attempts exhausted — error is set      |

## Configuration

The following defaults are used:

- `retries`: 2 (number of retry attempts)
- `timeout`: 10000ms (request timeout per attempt)
- `maxConcurrent`: 5 (maximum concurrent jobs)
- `proxyCooldown`: 30000ms (time before re-enabling a disabled proxy)
- `proxyFailureThreshold`: 3 (failures before disabling a proxy)
