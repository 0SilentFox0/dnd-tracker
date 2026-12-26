/** Runs `run` when the browser is idle (or after `fallbackMs` where requestIdleCallback is missing); returns a canceller. */
export function whenIdle(run: () => void, fallbackMs = 0): () => void {
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(run);

        return () => window.cancelIdleCallback(id);
    }

    const id = setTimeout(run, fallbackMs);

    return () => clearTimeout(id);
}
