// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
    SimBattle,
    SimPack,
} from '@/lib/utils/battle/simulation/types';
import { startSimulation } from '@/lib/workers/battle-sim-client';

const workers: FakeWorker[] = [];

class FakeWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: unknown = null;
    terminate = vi.fn();
    postMessage = vi.fn();

    constructor() {
        workers.push(this);
    }
}

beforeEach(() => {
    workers.length = 0;
    vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

const battle = (won: boolean): SimBattle => ({
    won,
    finished: true,
    rounds: 3,
    heroes: [{ id: 'a', down: !won, damage: 10, hpShare: 0.5 }],
});

const start = (draft: object | null) => {
    const run = startSimulation({ draft } as unknown as SimPack, 1, {
        progress: () => {},
    });

    run.result.catch(() => {});

    return run;
};

const send = (stored: SimBattle[], draft: SimBattle[]) =>
    workers[0].onmessage?.({
        data: {
            type: 'progress',
            done: stored.length + draft.length,
            total: 400,
            fresh: { stored, draft },
        },
    });

describe('startSimulation', () => {
    it('reports the battles received when stopped', async () => {
        const run = start({});

        send([battle(true)], [battle(false)]);
        send([battle(true)], [battle(false)]);

        expect(run.stop()).toMatchObject({
            stored: { battles: 2, winRate: 1 },
            draft: { battles: 2, winRate: 0 },
            stopped: 'user',
        });
        expect(workers[0].terminate).toHaveBeenCalled();
        await expect(run.result).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('gives no verdict without a draft', () => {
        const run = start(null);

        send([battle(true)], []);

        expect(run.stop()).toMatchObject({ draft: null, verdict: null });
    });

    it('has nothing to report before both sides have played', () => {
        expect(start(null).stop()).toBeNull();

        const run = start({});

        workers[1].onmessage?.({
            data: {
                type: 'progress',
                done: 1,
                total: 400,
                fresh: { stored: [battle(true)], draft: [] },
            },
        });

        expect(run.stop()).toBeNull();
    });
});
