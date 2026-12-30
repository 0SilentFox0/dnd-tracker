import { describe, expect, it, vi } from 'vitest';

import { duel } from './fixtures';

import '@/lib/test/install-systems';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import type { SimPack } from '@/lib/utils/battle/simulation/types';
import { runSimulation } from '@/lib/workers/battle-sim/runner';

const pack = (draft: SimPack['draft']): SimPack => ({
    stored: duel(),
    draft,
    spells: [],
    heroes: [{ id: 'a', name: 'a' }],
    enemies: [],
});

describe('runSimulation', () => {
    it('does not see a draft that changes nothing', async () => {
        const onProgress = vi.fn();

        const report = await runSimulation(pack(duel()), {
            runs: 3,
            seed: 1,
            now: () => 0,
            onProgress,
        });

        expect(report).toMatchObject({ verdict: 'untouched', stopped: null });
        expect(onProgress).toHaveBeenLastCalledWith(6, 6, {
            stored: [expect.objectContaining({ finished: true })],
            draft: [expect.objectContaining({ finished: true })],
        });
    });

    it('stops by time with a summary of what was played', async () => {
        let calls = 0;

        const report = await runSimulation(pack(null), {
            runs: 10,
            seed: 1,
            // the start, one battle in time, then past the limit
            now: () => (calls++ < 2 ? 0 : SIM_LIMITS.timeMs),
            onProgress: () => {},
        });

        expect(report).toMatchObject({
            stopped: 'time',
            draft: null,
            verdict: null,
        });
        expect(report.stored.battles).toBe(1);
    });
});
