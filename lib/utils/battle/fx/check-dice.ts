import { DICE_TOTAL_MS } from './dice';
import type { SystemDice } from './system-dice';

import type { LastCheck } from '@/types/battle/checks';

// headroom for the three.js chunk and a delta not yet in the FX queue
const WAIT_SLACK_MS = 1500;

const waiters = new Map<string, () => void>();

export function checkThrow(actorId: string, check: LastCheck): SystemDice {
    let seed = 7;

    for (const char of check.id)
        seed = (Math.imul(seed, 31) + char.charCodeAt(0)) | 0;

    return {
        key: `check:${check.id}`,
        actorId,
        spec: {
            seed: Math.abs(seed),
            groups: [[{ sides: check.sides, value: check.die }]],
        },
        onDone: () => waiters.get(check.id)?.(),
    };
}

/** The result card waits for the die to land, otherwise it covers it */
export function checkDiceLanded(
    id: string,
    signal: AbortSignal
): Promise<void> {
    return new Promise((resolve) => {
        const finish = () => {
            waiters.delete(id);
            clearTimeout(timer);
            resolve();
        };

        const timer = setTimeout(finish, DICE_TOTAL_MS + WAIT_SLACK_MS);

        waiters.set(id, finish);
        signal.addEventListener('abort', finish);
    });
}
