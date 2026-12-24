/** Shorter than a frame drop anybody notices, long enough to keep the total time. */
const SLICE_MS = 40;

const HIDDEN_MS = 100;

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Resolves once the page has drawn its current state; a hidden page draws nothing and goes on after `HIDDEN_MS`. */
export const painted = () =>
    new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 0));
        setTimeout(resolve, HIDDEN_MS);
    });

/** Runs a computation that yields between its parts on the main thread, giving the page back every `SLICE_MS`. */
export async function inSlices<T>(steps: Iterator<unknown, T>, signal?: AbortSignal): Promise<T> {
    for (;;) {
        // the page draws and handles input first, also before the first part
        await nextTask();
        signal?.throwIfAborted();

        const until = performance.now() + SLICE_MS;

        do {
            const step = steps.next();

            if (step.done) return step.value;
        } while (performance.now() < until);
    }
}

/** Runs the same computation in one go. */
export function atOnce<T>(steps: Iterator<unknown, T>): T {
    for (;;) {
        const step = steps.next();

        if (step.done) return step.value;
    }
}
