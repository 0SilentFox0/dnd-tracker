import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const spell = (level: number): CastableSpell => ({
    id: 's1',
    name: 'Bolt',
    level,
    groupId: null,
    definition: {
        dice: 1,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        effects: [
            { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
        ],
        raceModifiers: [],
    },
});

const recall = resolved({
    trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
    effects: [
        { kind: 'restoreSpellSlot', count: 1, level: 'cast', maxSlotLevel: 4 },
    ],
});

function cast(level: number, slotKey?: string) {
    const base = makeParticipant({ id: 'c', abilities: [recall] });

    const caster = {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: {
                '1': { max: 2, current: 1 },
                '3': { max: 2, current: 1 },
                '5': { max: 2, current: 1 },
            },
        },
    };

    const enemy = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    return castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell: spell(level),
        targetIds: ['e'],
        allParticipants: [caster, enemy],
        currentRound: 1,
        battleId: 'b1',
        diceRolls: [5],
        rng: seq(0),
        slotKey,
    }).casterUpdated.spellcasting.spellSlots;
}

describe('spellCast slotLevel', () => {
    it('refunds the spent slot level up to maxSlotLevel', () => {
        expect(cast(3, '3')['3'].current).toBe(1);
        expect(cast(1, '3')['3'].current).toBe(1);
        expect(cast(1, '1')['1'].current).toBe(1);
    });

    it('does not refund a slot above maxSlotLevel', () => {
        expect(cast(5, '5')['5'].current).toBe(0);
    });

    it('does not refund a cantrip (no slot spent)', () => {
        const s = cast(0);

        expect(s['1'].current).toBe(1);
        expect(s['3'].current).toBe(1);
    });
});
