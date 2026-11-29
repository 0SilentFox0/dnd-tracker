import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { resolvedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
import { traitEffects } from '@/systems/wfrp/rules/traits/read';

describe('granted wfrp traits', () => {
    it('a granted passive wfrpArmour is visible to the trait readers', () => {
        const armour = {
            ...resolved(
                {
                    trigger: { event: 'passive' },
                    effects: [
                        {
                            kind: 'wfrpArmour',
                            head: 1,
                            body: 2,
                            arm: 1,
                            leg: 1,
                        },
                    ] as never,
                },
                { type: 'effect', id: 'sp#0@c', name: 'Spell' }
            ),
            key: 'grant:sp#0:armour',
        };

        const base = makeParticipant({ id: 'a' });

        const p = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    makeEffect('fx', {
                        granted: { abilities: [armour], casterId: 'c' },
                    }),
                ],
            },
        };

        expect(traitEffects(resolvedAbilitiesOf(p))).toEqual([
            expect.objectContaining({ kind: 'wfrpArmour', body: 2 }),
        ]);
    });
});
