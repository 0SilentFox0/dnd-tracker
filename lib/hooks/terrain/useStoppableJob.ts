import { useEffect, useRef } from 'react';

/** One job at a time that somebody waits for: a newer one, `stop` or leaving the page aborts it. */
export function useStoppableJob(setBusy: (busy: boolean) => void) {
    const running = useRef<AbortController | null>(null);

    const stop = () => {
        running.current?.abort();
        running.current = null;
        setBusy(false);
    };

    useEffect(() => () => running.current?.abort(), []);

    const run = async (work: (signal: AbortSignal) => Promise<void>) => {
        const job = new AbortController();

        running.current?.abort();
        running.current = job;
        setBusy(true);

        try {
            await work(job.signal);
        } catch (error) {
            if (!job.signal.aborted) throw error;
        } finally {
            if (running.current === job) stop();
        }
    };

    return { run, stop };
}
