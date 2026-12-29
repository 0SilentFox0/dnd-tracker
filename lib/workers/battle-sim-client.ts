import type { SimPack, SimReport } from '@/lib/utils/battle/simulation/types';
import type { SimReply, SimRequest } from '@/lib/workers/battle-sim/messages';

/** A worker per run; `stop` kills it and rejects `result` with an AbortError */
export function startSimulation(
    pack: SimPack,
    seed: number,
    on: { progress(done: number, total: number): void }
): { result: Promise<SimReport>; stop(): void } {
    let stop = () => {};

    const result = new Promise<SimReport>((resolve, reject) => {
        const worker = new Worker(
            new URL('./battle-sim.worker.ts', import.meta.url),
            { type: 'module' }
        );

        const end = (settle: () => void) => {
            worker.terminate();
            settle();
        };

        stop = () =>
            end(() => reject(new DOMException('Stopped', 'AbortError')));

        worker.onmessage = ({ data }: MessageEvent<SimReply>) => {
            if (data.type === 'progress') on.progress(data.done, data.total);
            else if (data.type === 'done') end(() => resolve(data.report));
            else end(() => reject(new Error(data.message)));
        };

        worker.onerror = (event) =>
            end(() =>
                reject(new Error(event.message || 'battle simulation failed'))
            );

        worker.postMessage({ pack, seed } satisfies SimRequest);
    });

    return { result, stop };
}
