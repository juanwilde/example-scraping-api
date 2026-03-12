import axios, { AxiosError } from 'axios'
import { JobResult } from '../jobs/types'
import { proxyPool } from '../proxy/pool'

// ─── Scraper ──────────────────────────────────────────────────────────────────
//
// This is the core unit of work: fetch a URL through a proxy, with a timeout.
// It does NOT handle retries — that's the queue's responsibility.
// Single Responsibility: one function, one job.

interface FetchOptions {
  timeout: number;
}

interface FetchResult {
  statusCode: number;
  html: string;
  headers: Record<string, string>;
  proxyUsed: string;
}

// Simulates a scraping fetch. In the real world, you'd configure axios to
// actually route traffic through the proxy URL using an HTTP agent.
// For the interview demo we just do a real HTTP fetch to show the structure.
export async function fetchWithProxy(
  url: string,
  options: FetchOptions,
): Promise<FetchResult> {
  const proxyUrl = proxyPool.getNext()

  try {
    // NOTE: In a real implementation you'd pass the proxy as an httpsAgent:
    //   const { HttpsProxyAgent } = require('https-proxy-agent');
    //   httpsAgent: new HttpsProxyAgent(proxyUrl)
    // We skip that here to avoid network dependency in the demo.
    const response = await axios.get(url, {
      timeout: options.timeout,
      headers: {
        // Mimic a real browser to reduce bot detection
        'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
      },
      // Don't throw on non-2xx so we can handle status codes ourselves
      validateStatus: () => true,
    })

    proxyPool.reportSuccess(proxyUrl)

    // Convert axios headers to a plain object
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(response.headers)) {
      if (typeof value === 'string') headers[key] = value
    }

    return {
      statusCode: response.status,
      html: typeof response.data === 'string' ? response.data : JSON.stringify(response.data),
      headers,
      proxyUsed: proxyUrl,
    }
  } catch (err) {
    // Report the failure to the pool so it can track burned proxies
    proxyPool.reportFailure(proxyUrl)

    if (axios.isAxiosError(err)) {
      const axiosErr = err as AxiosError
      if (axiosErr.code === 'ECONNABORTED') {
        throw new Error(`timeout: request to ${url} exceeded ${options.timeout}ms`)
      }
      throw new Error(`network error: ${axiosErr.message}`)
    }

    throw err
  }
}

// ─── Retry Wrapper ────────────────────────────────────────────────────────────
//
// Retries a fetch with exponential backoff.
// Each attempt uses a fresh proxy from the pool (getNext() is called inside fetchWithProxy).
//
// Backoff schedule: attempt 0 = immediate, 1 = 1s wait, 2 = 2s wait, 3 = 4s wait
//
// Interview talking point: why exponential and not fixed-interval?
// → Fixed interval hammers a temporarily overloaded server. Exponential gives it time to recover.

export async function fetchWithRetry(
  url: string,
  options: FetchOptions,
  maxRetries: number,
): Promise<JobResult> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      const backoffMs = 1000 * Math.pow(2, attempt - 1) // 1s, 2s, 4s...
      console.log(`[Scraper] Retry ${attempt}/${maxRetries} for ${url} — waiting ${backoffMs}ms`)
      await sleep(backoffMs)
    }

    try {
      const result = await fetchWithProxy(url, options)

      // 429 = rate limited, 403 = blocked — treat as retryable failures
      // (don't report success to proxy pool for these)
      if (result.statusCode === 429 || result.statusCode === 403) {
        throw new Error(`blocked: server responded with ${result.statusCode}`)
      }

      return { ...result, attempts: attempt + 1 }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      console.warn(`[Scraper] Attempt ${attempt + 1} failed for ${url}: ${lastError.message}`)
    }
  }

  throw lastError ?? new Error('unknown error after retries')
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
