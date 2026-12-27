import { describe, expect, it } from 'vitest';

import { D20_SPELL_RESOURCE } from '../resource';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StoredSpellSlots } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';

const caster = (
    spellSlots: StoredSpellSlots,
    damageModel?: string
): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return {
        ...p,
        abilities: { ...p.abilities, damageModel: damageModel as never },
        spellcasting: { ...p.spellcasting, spellSlots },
    };
};

const slots = {
    '1': { max: 2, current: 0 },
    '2': { max: 1, current: 1 },
    '3': { max: 1, current: 1 },
    pact: { level: 2, max: 2, current: 2 },
};

const keys = (p: BattleParticipant, level: number) =>
    (D20_SPELL_RESOURCE.options?.(p, { level }) ?? []).map((o) => o.key);

describe('d20 options', () => {
    it('lists every slot that can pay, cheapest first', () => {
        expect(keys(caster(slots, '5e'), 1)).toEqual(['2', 'pact', '3']);
    });

    it('offers only the default slot where the caster does not pick', () => {
        expect(keys(caster(slots), 2)).toEqual(['2']);
        expect(keys(caster(slots), 1)).toEqual(['pact']);
    });

    it('offers nothing for a cantrip', () => {
        expect(keys(caster(slots, '5e'), 0)).toEqual([]);
    });
});

describe('d20 remaining and paid level', () => {
    it('reports the slot a spend took', () => {
        const before = caster(slots, '5e');

        const after = D20_SPELL_RESOURCE.spend(before, {
            level: 1,
            slotKey: 'pact',
        });

        expect(D20_SPELL_RESOURCE.remaining?.(before)).toBe(4);
        expect(D20_SPELL_RESOURCE.remaining?.(after)).toBe(3);
        expect(D20_SPELL_RESOURCE.paidLevel?.(before, after)).toEqual({
            level: 2,
            key: 'pact',
        });
        expect(D20_SPELL_RESOURCE.paidLevel?.(before, before)).toBeNull();
    });
});
