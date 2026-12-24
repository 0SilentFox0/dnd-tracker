import type {
    TerrainJobKind,
    TerrainJobOf,
    TerrainJobResults,
    TerrainMessage,
    TerrainReply,
    TerrainResult,
} from '@/lib/workers/terrain-jobs';

/** Far above the slowest job: without it a worker that died silently would lock the editor in "saving". */
const JOB_TIMEOUT_MS = 60_000;

const IDLE_MS = 30_000;

export interface TerrainPost<K extends TerrainJobKind> {
    job: TerrainJobOf<K>;
    /** Buffers made for this message only: the sender loses them. */
    transfer?: Transferable[];
}

export interface TerrainWorker {
    /**
     * Null when there is no worker, so the caller falls back. `build` makes the message when it is posted, and again
     * whenever the worker is restarted: transferred buffers and the masks held by the old one are gone.
     * Aborting `signal` rejects at once and restarts the worker, because a running job cannot be interrupted.
     */
    run<K extends TerrainJobKind>(build: () => TerrainPost<K>, signal?: AbortSignal): Promise<TerrainJobResults[K]> | null;
    /** Whose masks the worker keeps; null after a start, a failed job or a restart, then a full set has to be sent. */
    holder: object | null;
    /** The restarted worker crashed too: it is not started again. */
    readonly broken: boolean;
    /** Kills the running job; what is still awaited rejects. */
    dispose(): void;
}

interface Pending {
    send(target: Worker, id: number): void;
    resolve(result: TerrainResult): void;
    reject(error: unknown): void;
}

const isResultOf = <K extends TerrainJobKind>(kind: K | null, result: TerrainResult): result is TerrainResult<K> =>
    result.kind === kind;

/** A worker started by its first job; with `idleMs` it stops after that long without one and starts again on demand. */
export function createTerrainWorker({ idleMs }: { idleMs?: number } = {}): TerrainWorker {
    let worker: Worker | null = null;

    let crashes = 0;

    let disposed = false;

    let nextId = 1;

    let timer: ReturnType<typeof setTimeout> | undefined;

    const pending = new Map<number, Pending>();

    function stop(): void {
        clearTimeout(timer);
        worker?.terminate();
        worker = null;
        host.holder = null;
    }

    /** Jobs run one by one, so the silence is counted from the last answer, not from the post. */
    function watch(): void {
        clearTimeout(timer);

        if (pending.size > 0) timer = setTimeout(crashed, JOB_TIMEOUT_MS);
        else if (worker && idleMs !== undefined) timer = setTimeout(stop, idleMs);
    }

    function take(id: number): Pending | undefined {
        const job = pending.get(id);

        pending.delete(id);

        return job;
    }

    function start(): Worker | null {
        if (worker) return worker;

        if (disposed || crashes > 1 || typeof Worker === 'undefined') return null;

        try {
            const started = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });

            started.onmessage = (e: MessageEvent<TerrainReply>) => {
                const job = take(e.data.id);

                crashes = 0;
                watch();

                if (e.data.ok) return job?.resolve(e.data);

                host.holder = null;
                job?.reject(new Error(e.data.error));
            };

            started.onerror = () => {
                if (worker === started) crashed();
            };

            worker = started;
        } catch {
            crashes = 2;
        }

        return worker;
    }

    function post(target: Worker, id: number, job: Pending): void {
        try {
            job.send(target, id);
        } catch (error) {
            host.holder = null;
            take(id)?.reject(error instanceof Error ? error : new Error(String(error)));
        }
    }

    function restart(): void {
        stop();

        const next = pending.size > 0 ? start() : null;

        for (const [id, job] of [...pending]) {
            if (next) post(next, id, job);
            else take(id)?.reject(new Error('terrain worker failed'));
        }

        watch();
    }

    function crashed(): void {
        crashes++;
        restart();
    }

    function abandon(id: number, reason: unknown): void {
        const job = take(id);

        if (!job) return;

        job.reject(reason);
        restart();
    }

    const host: TerrainWorker = {
        holder: null,
        get broken() {
            return crashes > 1;
        },
        run<K extends TerrainJobKind>(build: () => TerrainPost<K>, signal?: AbortSignal) {
            if (signal?.aborted) return Promise.reject(signal.reason);

            const target = start();

            if (!target) return null;

            return new Promise<TerrainJobResults[K]>((resolve, reject) => {
                const id = nextId++;

                let kind: K | null = null;

                const job: Pending = {
                    send(to, as) {
                        const { job: body, transfer = [] } = build();

                        kind = body.kind;
                        to.postMessage({ id: as, job: body } satisfies TerrainMessage<TerrainJobOf<K>>, transfer);
                    },
                    resolve(result) {
                        if (isResultOf(kind, result)) resolve(result.value);
                        else reject(new Error('terrain worker: an answer to another job'));
                    },
                    reject,
                };

                pending.set(id, job);
                signal?.addEventListener('abort', () => abandon(id, signal.reason), { once: true });
                post(target, id, job);

                if (pending.size <= 1) watch();
            });
        },
        dispose() {
            disposed = true;
            stop();

            for (const id of [...pending.keys()]) take(id)?.reject(new Error('terrain worker closed'));
        },
    };

    return host;
}

/** A worker for one-off jobs; a broken one is replaced. */
export function createSharedWorker(): () => TerrainWorker {
    let shared: TerrainWorker | null = null;

    return () => {
        if (!shared || shared.broken) shared = createTerrainWorker({ idleMs: IDLE_MS });

        return shared;
    };
}

/** For the generator and the encoding of a bake: the editor has its own worker, closed with it. */
export const sharedTerrainWorker = createSharedWorker();

/** Runs a job off the main thread; null when workers are unavailable so the caller can fall back. */
export function runTerrainJob<K extends TerrainJobKind>(
    job: TerrainJobOf<K>,
    signal?: AbortSignal
): Promise<TerrainJobResults[K]> | null {
    return sharedTerrainWorker().run<K>(() => ({ job }), signal);
}
