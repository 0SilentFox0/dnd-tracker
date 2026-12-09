import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const pool: CastableSpell = {
    id: 'mh',
    name: 'Mass Heal',
    level: 1,
    groupId: 'g',
    definition: {
        executionMode: 'auto',
        dice: 0,
        cost: 'action',
        concentration: false,
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects: [{ kind: 'heal', amount: 100, pool: true }],
        raceModifiers: [],
    } as unknown as CastableSpell['definition'],
};

describe('heal pool in a spell cast', () => {
    it('splits one pool across the cast targets', () => {
        const caster = makeParticipant({ id: 'c', hp: 300, maxHp: 300 });

        const a = makeParticipant({ id: 'a', hp: 1, maxHp: 300 });

        const b = makeParticipant({ id: 'b', hp: 1, maxHp: 300 });

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster: {
                ...caster,
                spellcasting: {
                    ...caster.spellcasting,
                    spellSlots: { '1': { max: 1, current: 1 } },
                },
            },
            spell: pool,
            targetIds: ['a', 'b'],
            slotKey: '1',
            allParticipants: [caster, a, b],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
        });

        const hp = (id: string) =>
            r.allParticipantsUpdated.find((p) => p.basicInfo.id === id)!
                .combatStats.currentHp;

        expect(r.success).toBe(true);
        expect(hp('a') - 1 + (hp('b') - 1)).toBe(100);
        expect(hp('a')).toBe(51);
    });
});
