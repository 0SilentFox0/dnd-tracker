import { reportOf } from '@/lib/utils/battle/simulation/summary';
import type {
    SimBattles,
    SimPack,
    SimReport,
} from '@/lib/utils/battle/simulation/types';
import type { SimReply, SimRequest } from '@/lib/workers/battle-sim/messages';

/**
 * A worker per run; `stop` kills it at once, rejects `result` with an AbortError
 * and returns the report of the battles already received, null before the first one
 */
export function startSimulation(
    pack: SimPack,
    seed: number,
    on: { progress(done: number, total: number): void }
): { result: Promise<SimReport>; stop(): SimReport | null } {
    const played: SimBattles = { stored: [], draft: [] };

    let kill = () => {};

    const result = new Promise<SimReport>((resolve, reject) => {
        const worker = new Worker(
            new URL('./battle-sim.worker.ts', import.meta.url),
            { type: 'module' }
        );

        const end = (settle: () => void) => {
            worker.terminate();
            settle();
        };

        kill = () =>
            end(() => reject(new DOMException('Stopped', 'AbortError')));

        worker.onmessage = ({ data }: MessageEvent<SimReply>) => {
            if (data.type === 'progress') {
                played.stored.push(...data.fresh.stored);
                played.draft.push(...data.fresh.draft);
                on.progress(data.done, data.total);
            } else if (data.type === 'done') end(() => resolve(data.report));
            else end(() => reject(new Error(data.message)));
        };

        worker.onerror = (event) =>
            end(() =>
                reject(new Error(event.message || 'battle simulation failed'))
            );

        worker.postMessage({ pack, seed } satisfies SimRequest);
    });

    const stop = () => {
        kill();

        const { stored, draft } = played;

        return stored.length && (!pack.draft || draft.length)
            ? reportOf(stored, pack.draft ? draft : null, 'user')
            : null;
    };

    return { result, stop };
}
