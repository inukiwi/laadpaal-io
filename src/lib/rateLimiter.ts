export interface RateLimiterOptions {
  /** Maximum requests started per second (strictly below NDW's 10 req/s limit). */
  requestsPerSecond: number;
  /** Maximum simultaneous in-flight requests. */
  maxConcurrent: number;
  /** Maximum retry attempts on HTTP 429. */
  maxRetries?: number;
  /** Base exponential backoff delay in ms for HTTP 429 retries. */
  baseBackoffMs?: number;
}

export class RateLimitExceededError extends Error {
  readonly retryAfterMs: number;

  constructor(retryAfterMs: number) {
    super(`Te veel verzoeken (HTTP 429). Probeer opnieuw over ${Math.ceil(retryAfterMs / 1000)}s.`);
    this.name = 'RateLimitExceededError';
    this.retryAfterMs = retryAfterMs;
  }
}

export function parseRetryAfterMs(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number.parseFloat(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(30_000, Math.max(250, Math.round(seconds * 1000)));
  }
  const targetMs = Date.parse(header);
  if (Number.isFinite(targetMs)) {
    return Math.min(30_000, Math.max(250, targetMs - Date.now()));
  }
  return fallbackMs;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Client-side request pacing + concurrency guard + HTTP 429 exponential backoff.
 */
export class RequestRateLimiter {
  private readonly minIntervalMs: number;
  private readonly maxConcurrent: number;
  private readonly maxRetries: number;
  private readonly baseBackoffMs: number;

  private activeCount = 0;
  private nextSlotTime = 0;
  private queue: Array<() => void> = [];

  constructor(options: RateLimiterOptions) {
    this.minIntervalMs = Math.ceil(1000 / Math.max(1, options.requestsPerSecond));
    this.maxConcurrent = Math.max(1, options.maxConcurrent);
    this.maxRetries = options.maxRetries ?? 2;
    this.baseBackoffMs = options.baseBackoffMs ?? 600;
  }

  private async acquireSlot(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    }

    if (this.activeCount >= this.maxConcurrent) {
      await new Promise<void>((resolve, reject) => {
        const wake = () => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        };
        const onAbort = () => {
          const idx = this.queue.indexOf(wake);
          if (idx >= 0) this.queue.splice(idx, 1);
          reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
        };
        this.queue.push(wake);
        signal?.addEventListener('abort', onAbort, { once: true });
      });
    }

    this.activeCount += 1;

    const now = Date.now();
    const scheduled = Math.max(now, this.nextSlotTime);
    this.nextSlotTime = scheduled + this.minIntervalMs;

    const waitMs = scheduled - now;
    if (waitMs > 0) {
      try {
        await sleepWithAbort(waitMs, signal);
      } catch (err) {
        this.releaseSlot();
        throw err;
      }
    }
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  async schedule<T>(
    task: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    let attempt = 0;
    while (true) {
      await this.acquireSlot(signal);
      let released = false;
      const releaseOnce = () => {
        if (!released) {
          released = true;
          this.releaseSlot();
        }
      };

      try {
        return await task();
      } catch (err) {
        if (err instanceof RateLimitExceededError && attempt < this.maxRetries) {
          const backoffMs = Math.max(
            err.retryAfterMs,
            this.baseBackoffMs * 2 ** attempt,
          );
          attempt += 1;
          releaseOnce();
          await sleepWithAbort(backoffMs, signal);
          continue;
        }
        throw err;
      } finally {
        releaseOnce();
      }
    }
  }
}
