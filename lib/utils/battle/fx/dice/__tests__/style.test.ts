import { describe, expect, it } from 'vitest';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import { styleDice } from '@/lib/utils/battle/fx/dice';

const gold = { ...CLASSIC_DICE_STYLE, ink: '#ffd700' };

const resolve = (id: string) => (id === 'a' ? gold : undefined);

describe('styleDice', () => {
    it('resolves a style per die and falls back for untagged dice', () => {
        const spec = {
            seed: 1,
            groups: [
                [
                    { sides: 20 as const, value: 3, rollerId: 'a' },
                    { sides: 20 as const, value: 4, rollerId: 'b' },
                    { sides: 6 as const, value: 2 },
                ],
            ],
        };

        const out = styleDice(spec, resolve, 'a');

        expect(out.groups[0].map((d) => d.style)).toEqual([
            gold,
            undefined,
            gold,
        ]);
    });

    it('does not mutate the input spec', () => {
        const spec = {
            seed: 1,
            groups: [[{ sides: 20 as const, value: 3, rollerId: 'a' }]],
        };

        styleDice(spec, resolve, 'a');

        expect(spec.groups[0][0]).not.toHaveProperty('style');
    });
});
