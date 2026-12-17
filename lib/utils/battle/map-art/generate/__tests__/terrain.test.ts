import { describe, expect, it } from 'vitest';

import { type BiomeDef,BIOMES } from '../biomes';
import { floorCodes } from '../floor-codes';
import { terrainPass } from '../passes/terrain';
import { biomeOf, draftOf, params, rngFor } from './helpers';

const run = (over = {}, cols = 30, rows = 30, biome?: BiomeDef) => {
    const p = params(over);

    const d = draftOf(cols, rows);

    terrainPass(d, p, biome ?? biomeOf(p), rngFor(p));

    return d;
};

describe('terrainPass', () => {
    it('fills every cell with a code of a biome ground family', () => {
        const d = run();

        const allowed = new Set(
            BIOMES.forest.ground.flatMap((g) => floorCodes(g.family))
        );

        for (const code of d.floor) expect(allowed.has(code)).toBe(true);
    });

    it('is deterministic for a seed', () => {
        expect([...run({ seed: 7 }).floor]).toEqual([...run({ seed: 7 }).floor]);
    });

    it('uses only one family when the biome has one', () => {
        const single = { ...BIOMES.snow, ground: [{ family: 'snow', weight: 1 }] };

        const d = run({ biome: 'snow' }, 30, 30, single);

        const allowed = new Set(floorCodes('snow'));

        for (const code of d.floor) expect(allowed.has(code)).toBe(true);
    });

    it('follows the family weights on average', () => {
        const [first] = BIOMES.forest.ground;

        const total = BIOMES.forest.ground.reduce((sum, g) => sum + g.weight, 0);

        const heavy = new Set(floorCodes(first.family));

        let share = 0;

        for (let seed = 1; seed <= 20; seed++) {
            const d = run({ seed });

            share += [...d.floor].filter((c) => heavy.has(c)).length / d.floor.length;
        }

        expect(Math.abs(share / 20 - first.weight / total)).toBeLessThan(0.15);
    });

    it('with variety shares the first family follows its own share, not the biome weight', () => {
        const heavy = new Set(floorCodes(BIOMES.forest.ground[0].family));

        const share = (first: number) => {
            const rest = (1 - first) / 2;

            const d = run({ seed: 3, variety: { octaves: 3, shares: [first, rest, rest], stampFactor: 1 } });

            return [...d.floor].filter((c) => heavy.has(c)).length / d.floor.length;
        };

        expect(share(0.8)).toBeGreaterThan(share(0.2) + 0.2);
    });
});
