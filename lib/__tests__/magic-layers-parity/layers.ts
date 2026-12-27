// Random `magicLayers` sections from a seed
import { pick } from './world';

import type { Rng } from '@/lib/utils/common/rng';
import { MAGIC_PAYMENTS } from '@/lib/utils/rules/magic-layers/schema';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';

export const SCALE_ID = 'doom';

export const SCALE = ScaleSchema.parse({
    id: SCALE_ID,
    name: 'Doom',
    enabled: true,
    color: SCALE_COLORS[0],
    appliesTo: 'all',
    min: 0,
    max: 40,
    start: 20,
    visibleTo: 'all',
    keep: 'always',
    recovery: [],
    fear: false,
    thresholds: [],
});

export function randomLayers(rng: Rng): Record<string, unknown> {
    const int = (from: number, to: number) =>
        from + Math.floor(rng() * (to - from + 1));

    const byLevel = (from: number, to: number) =>
        Array.from({ length: 9 }, () => int(from, to));

    const payment = pick(MAGIC_PAYMENTS, rng);

    return {
        payment,
        shortfall: pick(['refuse', 'health'], rng),
        prices: byLevel(0, 12),
        healthPrices: byLevel(1, 30),
        mana: {
            name: '',
            color: '#4f81bd',
            view: 'bar',
            max: pick(['slots', { formula: '3 + hero_level * 2' }], rng),
        },
        charges: {
            uses: byLevel(0, 3),
            per: pick(['battle', 'short', 'long'], rng),
        },
        scale:
            payment === 'scale'
                ? { id: SCALE_ID, change: pick(['spend', 'gain'], rng) }
                : null,
        recovery: {
            short: pick(['none', 'half', 'all', int(1, 8)], rng),
            perRound: pick([0, 0, int(1, 6)], rng),
            start: pick(['full', 'full', 'empty'], rng),
        },
        roll:
            rng() < 0.3
                ? {
                      bonus: pick([int(-2, 6), 'spellAttack'], rng),
                      atLeast: int(5, 18),
                      perLevel: int(0, 3),
                      fromLevel: int(1, 3),
                      rolls: pick(['player', 'auto'], rng),
                      onFail: {
                          cost: pick(['full', 'half', 'none'], rng),
                          effects: [],
                      },
                  }
                : null,
        weight: { perUnit: 1, healthPerUnit: 0.5, testFail: 'half' },
    };
}
