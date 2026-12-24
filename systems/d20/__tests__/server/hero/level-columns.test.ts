import { describe, expect, it } from 'vitest';

import { levelColumns } from '@/systems/d20/server/hero/level-columns';

const current = {
    level: 3,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    spellSlots: { '1': { max: 3, current: 1 } },
};

const columns = (data: Parameters<typeof levelColumns>[0]['data']) =>
    levelColumns({
        current,
        data,
        campaign: { maxLevel: 20 },
        race: null,
        rng: () => 0,
    });

describe('levelColumns', () => {
    it('the same level brings neither slots nor scores', () => {
        expect(columns({ level: 3, strength: 12 })).toEqual({});
        expect(columns({ strength: 12 })).toEqual({});
    });

    it('up: +1 per level over the scores of the body, slots grow by the table', () => {
        expect(columns({ level: 5, strength: 12 })).toEqual({
            strength: 14,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            spellSlots: {
                '1': { max: 3, current: 1 },
                '2': { max: 1, current: 1 },
                '4': { max: 1, current: 1 },
            },
        });
    });

    it('down: the table, current is cut, universal stays', () => {
        expect(
            columns({
                level: 1,
                spellSlots: {
                    '1': { max: 3, current: 3 },
                    universal: { max: 1, current: 0 },
                },
            })
        ).toEqual({
            spellSlots: {
                '1': { max: 2, current: 2 },
                universal: { max: 1, current: 0 },
            },
        });
    });
});
