// ─── Scraper Unit Tests ───────────────────────────────────────────────────────

jest.mock('../src/proxy/pool', () => ({
  proxyPool: {
    getNext: jest.fn().mockReturnValue('http://proxy-mock:8080'),
    reportSuccess: jest.fn(),
    reportFailure: jest.fn(),
  },
}))

jest.mock('axios', () => ({
  get: jest.fn(),
  isAxiosError: jest.fn(),
}))

import axios from 'axios'
import { fetchWithProxy } from '../src/queue/scraper'
import { proxyPool } from '../src/proxy/pool'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const axiosAny = axios as any

describe('fetchWithProxy()', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    axiosAny.isAxiosError.mockReturnValue(false)
  })

  it('returns result and reports success on 200', async () => {
    axiosAny.get.mockResolvedValue({
      status: 200,
      data: '<html>ok</html>',
      headers: { 'content-type': 'text/html' },
    })

    const result = await fetchWithProxy('https://example.com', { timeout: 5000 })

    expect(result.statusCode).toBe(200)
    expect(result.html).toBe('<html>ok</html>')
    expect(result.proxyUsed).toBe('http://proxy-mock:8080')
    expect(proxyPool.reportSuccess).toHaveBeenCalledWith('http://proxy-mock:8080')
  })

  it('throws and reports proxy failure on network error', async () => {
    const error = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' })
    axiosAny.get.mockRejectedValue(error)
    axiosAny.isAxiosError.mockReturnValue(true)

    await expect(fetchWithProxy('https://example.com', { timeout: 5000 })).rejects.toThrow()
    expect(proxyPool.reportFailure).toHaveBeenCalledWith('http://proxy-mock:8080')
  })

  it('throws a descriptive timeout error on ECONNABORTED', async () => {
    const error = Object.assign(new Error('timeout exceeded'), { code: 'ECONNABORTED' })
    axiosAny.get.mockRejectedValue(error)
    axiosAny.isAxiosError.mockReturnValue(true)

    await expect(fetchWithProxy('https://example.com', { timeout: 100 })).rejects.toThrow(/timeout/)
    expect(proxyPool.reportFailure).toHaveBeenCalledWith('http://proxy-mock:8080')
  })
})
