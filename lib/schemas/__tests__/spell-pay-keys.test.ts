import { describe, expect, it } from 'vitest';

import {
    castSpellSchema,
    counterWindowSchema,
} from '@/lib/schemas/battle/battles';
import { utilityCastSchema } from '@/lib/schemas/characters/out-of-combat';

/** A level 0 spell with a weight is paid under these */
describe('request schemas of a level 0 price', () => {
    it.each(['pay:0', 'hp:0'])('accept %s', (slotKey) => {
        const cast = { casterId: 'c', spellId: 's', targetIds: [], slotKey };

        expect(castSpellSchema.shape.slotKey.safeParse(slotKey).success).toBe(
            true
        );
        expect(
            utilityCastSchema.safeParse({ spellId: cast.spellId, slotKey })
                .success
        ).toBe(true);
    });

    it.each(['counter', 'reaction'])('accept slot level 0 of %s', (action) => {
        expect(
            counterWindowSchema.safeParse({
                action,
                windowId: 'w',
                reactorId: 'r',
                optionId: 'o',
                slotLevel: 0,
            }).success
        ).toBe(true);
    });
});
