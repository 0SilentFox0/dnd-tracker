import { describe, expect, it } from 'vitest';

import { caster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpUtilityCast } from '@/systems/wfrp/server/utility-cast';

const run = (effects: Record<string, unknown>[], resources = {}, sl = 2) =>
    wfrpUtilityCast({
        participant: caster(),
        effects: effects as { kind: string }[],
        sl,
        resources,
        rules: WFRP_RULES,
    });

describe('wfrpUtilityCast', () => {
    it('queues corruption relief with the SL bonus', () => {
        const r = run([{ kind: 'wfrpCorruption', delta: -1, perSl: 2 }]);

        expect(r).toEqual({ wfrpPending: { corruption: -2 } });
    });

    it('adds to the stored queue', () => {
        const r = run(
            [{ kind: 'wfrpAilment', ailment: 'festering', op: 'inflict' }],
            { wfrpPending: { corruption: 1 } }
        );

        expect(r?.wfrpPending).toEqual({
            corruption: 1,
            ailments: [{ kind: 'festering', op: 'inflict' }],
        });
    });

    it('returns nothing for spells without body effects', () => {
        expect(run([{ kind: 'damage' }])).toBeUndefined();
    });
});
