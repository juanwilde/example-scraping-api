// ─── Proxy Pool ───────────────────────────────────────────────────────────────
//
// Manages a list of proxies and rotates through them. Also tracks failure
// counts so "burned" proxies (consistently failing) can be temporarily removed.
//
// Interview talking point: in production you'd back this with Redis so multiple
// worker processes share the same proxy state. Here we use in-memory for simplicity.

interface ProxyEntry {
  url: string;
  failures: number;
  lastFailedAt?: Date;
  disabled: boolean;
}

const FAILURE_THRESHOLD = 3          // how many failures before disabling
const COOLDOWN_MS = 30_000           // 30s cooldown before re-enabling a proxy

export class ProxyPool {
  private proxies: ProxyEntry[]
  private currentIndex: number = 0

  constructor(proxyUrls: string[]) {
    this.proxies = proxyUrls.map((url) => ({
      url,
      failures: 0,
      disabled: false,
    }))
  }

  // Round-robin: returns the next available (non-disabled) proxy.
  // If all proxies are disabled, it resets cooldowns and tries again
  // (fail-open strategy: better to use a burned proxy than serve no traffic).
  getNext(): string {
    const active = this.getActive()

    if (active.length === 0) {
      console.warn('[ProxyPool] All proxies disabled — resetting cooldowns (fail-open)')
      this.resetAll()
      return this.proxies[0].url
    }

    // Rotate within active proxies only
    const proxy = active[this.currentIndex % active.length]
    this.currentIndex++
    return proxy.url
  }

  // Call this when a proxy succeeds — resets its failure count
  reportSuccess(url: string): void {
    const entry = this.find(url)
    if (entry) {
      entry.failures = 0
      entry.disabled = false
    }
  }

  // Call this when a proxy fails — increments counter, disables if over threshold
  reportFailure(url: string): void {
    const entry = this.find(url)
    if (!entry) return

    entry.failures++
    entry.lastFailedAt = new Date()

    if (entry.failures >= FAILURE_THRESHOLD) {
      entry.disabled = true
      console.warn(`[ProxyPool] Proxy ${url} disabled after ${entry.failures} failures`)
    }
  }

  // Re-enable proxies that have been cooling down long enough
  reEnableCooledDown(): void {
    const now = Date.now()
    for (const entry of this.proxies) {
      if (
        entry.disabled &&
        entry.lastFailedAt &&
        now - entry.lastFailedAt.getTime() > COOLDOWN_MS
      ) {
        entry.disabled = false
        entry.failures = 0
        console.log(`[ProxyPool] Re-enabled proxy ${entry.url} after cooldown`)
      }
    }
  }

  // Useful for health checks / debugging
  getStats(): Array<{ url: string; failures: number; disabled: boolean }> {
    return this.proxies.map(({ url, failures, disabled }) => ({
      url,
      failures,
      disabled,
    }))
  }

  private getActive(): ProxyEntry[] {
    this.reEnableCooledDown()
    return this.proxies.filter((p) => !p.disabled)
  }

  private find(url: string): ProxyEntry | undefined {
    return this.proxies.find((p) => p.url === url)
  }

  private resetAll(): void {
    for (const entry of this.proxies) {
      entry.disabled = false
      entry.failures = 0
    }
  }
}

// Default proxy pool — fake URLs for the interview demo.
// In production these would come from a config file or environment variable.
export const proxyPool = new ProxyPool([
  'http://proxy-1.example.internal:8080',
  'http://proxy-2.example.internal:8080',
  'http://proxy-3.example.internal:8080',
  'http://proxy-4.example.internal:8080',
  'http://proxy-5.example.internal:8080',
])
