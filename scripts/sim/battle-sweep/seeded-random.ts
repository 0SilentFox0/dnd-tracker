import crypto from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';

import { hashSeed, mulberry32 } from '@/lib/utils/terrain/settlement/rng';

export function parseSeed(
    argv: readonly string[],
    env?: string
): number | undefined {
    const at = argv.indexOf('--seed');

    const raw = at < 0 ? env : (argv[at + 1] ?? '');

    if (raw === undefined || (at < 0 && raw === '')) return undefined;

    if (!/^\d+$/.test(raw))
        throw new Error(`--seed must be a non-negative integer, got "${raw}"`);

    return Number(raw);
}

const CLOCK_START = Date.UTC(2027, 0, 1);

/** Ids have their own stream: one id more or less must not shift the dice. The clock stands still inside a step. */
export function seededSource(seed: number) {
    let dice = mulberry32(0);

    let ids = dice;

    let steps = 0;

    const restart = (step: string) => {
        dice = mulberry32(hashSeed(`${seed}|${step}`));
        ids = mulberry32(hashSeed(`${seed}|${step}|ids`));
        steps++;
    };

    restart('');

    return {
        random: () => dice(),
        uuid: () =>
            'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
                Math.floor(ids() * 16).toString(16)
            ) as ReturnType<typeof crypto.randomUUID>,
        now: () => CLOCK_START + steps * 1000,
        restart,
    };
}

const seed = parseSeed(process.argv, process.env.SWEEP_SEED);

export const SEEDED = seed === undefined ? null : seededSource(seed);

/** A fixed id for a row the sweep creates; without a seed the database gives one. */
export const seededId = (id: string) => (SEEDED ? { id } : {});

if (SEEDED) {
    const { random, uuid, now } = SEEDED;

    Math.random = random;
    // participant ids carry Date.now(), and the text of a critical is picked by the ids
    Date.now = now;
    crypto.randomUUID = uuid;
    globalThis.crypto.randomUUID = uuid;
    syncBuiltinESMExports();
}
