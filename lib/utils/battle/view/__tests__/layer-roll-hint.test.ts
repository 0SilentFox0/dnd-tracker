import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { layerRollHint } from '@/lib/utils/battle/view/magic';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { Ruleset } from '@/lib/utils/rules/schema';

const rollWith = (bonusHidden?: boolean): Ruleset => ({
    ...DEFAULT_RULES,
    magicLayers: {
        ...DEFAULT_RULES.magicLayers,
        roll: {
            bonus: 0,
            ...(bonusHidden && { bonusHidden }),
            atLeast: 10,
            perLevel: 1,
            fromLevel: 1,
            rolls: 'player',
            onFail: { cost: 'full', effects: [] },
        },
    },
});

describe('the die field of the campaign roll', () => {
    const caster = makeParticipant({ id: 'h' });

    it('shows a number bonus', () => {
        expect(layerRollHint(rollWith(), caster, 2)).toEqual({
            target: 12,
            bonus: 0,
        });
    });

    it('names no number for a bonus only the DM knows', () => {
        expect(layerRollHint(rollWith(true), caster, 2)).toEqual({
            target: 12,
            hidden: true,
        });
    });
});
