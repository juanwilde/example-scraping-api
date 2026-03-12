import { ProxyPool } from '../src/proxy/pool'

// ─── ProxyPool Tests ──────────────────────────────────────────────────────────

describe('ProxyPool', () => {
  const makePool = (n = 3) =>
    new ProxyPool(
      Array.from({ length: n }, (_, i) => `http://proxy-${i + 1}:8080`),
    )

  describe('getNext()', () => {
    it('rotates through proxies in round-robin order', () => {
      const pool = makePool(3)
      expect(pool.getNext()).toBe('http://proxy-1:8080')
      expect(pool.getNext()).toBe('http://proxy-2:8080')
      expect(pool.getNext()).toBe('http://proxy-3:8080')
      // wraps back around
      expect(pool.getNext()).toBe('http://proxy-1:8080')
    })

    it('skips disabled proxies', () => {
      const pool = makePool(3)
      // Burn proxy-1 past the threshold
      pool.reportFailure('http://proxy-1:8080')
      pool.reportFailure('http://proxy-1:8080')
      pool.reportFailure('http://proxy-1:8080')

      // proxy-1 should never appear now
      const seen = new Set<string>()
      for (let i = 0; i < 10; i++) seen.add(pool.getNext())

      expect(seen.has('http://proxy-1:8080')).toBe(false)
    })

    it('fail-opens when all proxies are disabled', () => {
      const pool = makePool(1)
      pool.reportFailure('http://proxy-1:8080')
      pool.reportFailure('http://proxy-1:8080')
      pool.reportFailure('http://proxy-1:8080')

      // Should not throw — returns the only proxy after reset
      expect(() => pool.getNext()).not.toThrow()
    })
  })

  describe('reportFailure()', () => {
    it('disables a proxy after 3 failures', () => {
      const pool = makePool(2)
      const stats = () => pool.getStats()

      pool.reportFailure('http://proxy-1:8080')
      expect(stats()[0].disabled).toBe(false) // not yet

      pool.reportFailure('http://proxy-1:8080')
      expect(stats()[0].disabled).toBe(false) // still not

      pool.reportFailure('http://proxy-1:8080')
      expect(stats()[0].disabled).toBe(true)  // now disabled
    })
  })

  describe('reportSuccess()', () => {
    it('resets failure count after a success', () => {
      const pool = makePool(1)
      pool.reportFailure('http://proxy-1:8080')
      pool.reportFailure('http://proxy-1:8080')
      pool.reportSuccess('http://proxy-1:8080')

      expect(pool.getStats()[0].failures).toBe(0)
      expect(pool.getStats()[0].disabled).toBe(false)
    })
  })
})
