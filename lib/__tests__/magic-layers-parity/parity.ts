import { expect } from 'vitest';

import { playBattle, recordOf } from './battle';
import { recordFile } from './record';
import { type Pack } from './world';

import type { Ruleset } from '@/lib/utils/rules/schema';

export const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

const READABLE = 3;

export async function sameAsRecorded(
    name: string,
    rules: Ruleset,
    pack: Pack
) {
    const file = recordFile(`${name}.recorded`);

    const total = { casts: 0, refused: 0, windows: 0 };

    const differing: string[] = [];

    for (const seed of SEEDS) {
        const got = recordOf(
            await playBattle({ seed, rules, pack }),
            seed <= READABLE
        );

        const want = file.expected(String(seed), got);

        total.casts += got.casts;
        total.refused += got.refused;
        total.windows += got.windows;

        try {
            expect(got).toEqual(want);
        } catch (error) {
            if (!differing.length) console.error(error);

            differing.push(
                `seed ${seed}: ${Object.keys(want)
                    .filter(
                        (k) =>
                            JSON.stringify(want[k as 'rng']) !==
                            JSON.stringify(got[k as 'rng'])
                    )
                    .join(' ')}`
            );
        }
    }

    file.save();
    console.info(name, total);
    expect(differing).toEqual([]);

    return total;
}
