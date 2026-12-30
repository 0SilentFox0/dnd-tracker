import '@/lib/zod/jitless';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import type { SimReply, SimRequest } from '@/lib/workers/battle-sim/messages';
import { runSimulation } from '@/lib/workers/battle-sim/runner';
import { installSimSystems } from '@/lib/workers/battle-sim/systems';

const reply = (message: SimReply) => self.postMessage(message);

self.addEventListener('message', async (e: MessageEvent<SimRequest>) => {
    const { pack, seed } = e.data;

    try {
        await installSimSystems(
            [pack.stored, pack.draft].flatMap((s) => s?.rules.system ?? [])
        );

        const report = await runSimulation(pack, {
            runs: SIM_LIMITS.runs,
            seed,
            now: () => performance.now(),
            onProgress: (done, total, fresh) =>
                reply({ type: 'progress', done, total, fresh }),
        });

        reply({ type: 'done', report });
    } catch (error) {
        reply({
            type: 'error',
            message: error instanceof Error ? error.message : String(error),
        });
    }
});

// nobody would answer an unreadable message: throwing reaches the page as an error
self.addEventListener('messageerror', () => {
    throw new Error('battle simulation: unreadable message');
});
