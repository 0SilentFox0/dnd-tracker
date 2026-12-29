import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { reportOf } from '@/lib/utils/battle/simulation/summary';
import type {
    SimBattle,
    SimBattles,
    SimPack,
    SimReport,
} from '@/lib/utils/battle/simulation/types';
import { playBattle } from '@/lib/workers/battle-sim/table';

export async function runSimulation(
    pack: SimPack,
    opts: {
        runs: number;
        seed: number;
        now: () => number;
        /** `fresh` holds the battles played since the last call */
        onProgress(done: number, total: number, fresh: SimBattles): void;
    }
): Promise<SimReport> {
    const { runs, seed, now, onProgress } = opts;

    const total = runs * (pack.draft ? 2 : 1);

    const stored: SimBattle[] = [];

    const draft: SimBattle[] = [];

    const startedAt = now();

    let stopped: SimReport['stopped'] = null;

    // the sides take turns: a stop by time leaves samples of the same size
    for (let i = 0; i < runs; i++) {
        if (now() - startedAt >= SIM_LIMITS.timeMs) {
            stopped = 'time';
            break;
        }

        stored.push(await playBattle(pack.stored, pack.spells, seed + i));

        if (pack.draft)
            draft.push(await playBattle(pack.draft, pack.spells, seed + i));

        onProgress(stored.length + draft.length, total, {
            stored: stored.slice(-1),
            draft: draft.slice(-1),
        });
    }

    return reportOf(stored, pack.draft ? draft : null, stopped);
}
