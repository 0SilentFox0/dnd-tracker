export interface RetryingLoader<T> {
    /** Cached success; after a failure resolves null until the backoff expires, then retries. */
    get(key: string): Promise<T | null>;
}

export function createRetryingLoader<T>(
    load: (key: string) => Promise<T>,
    opts: { baseMs?: number; maxMs?: number; now?: () => number } = {}
): RetryingLoader<T> {
    const { baseMs = 2000, maxMs = 60_000, now = Date.now } = opts;

    const ok = new Map<string, Promise<T>>();

    const failed = new Map<string, { until: number; attempts: number }>();

    return {
        async get(key) {
            const cached = ok.get(key);

            if (cached) return cached;

            const fail = failed.get(key);

            if (fail && now() < fail.until) return null;

            const pending = load(key);

            ok.set(key, pending);

            try {
                const value = await pending;

                failed.delete(key);

                return value;
            } catch {
                ok.delete(key);

                const attempts = (fail?.attempts ?? 0) + 1;

                failed.set(key, { attempts, until: now() + Math.min(maxMs, baseMs * 2 ** (attempts - 1)) });

                return null;
            }
        },
    };
}
