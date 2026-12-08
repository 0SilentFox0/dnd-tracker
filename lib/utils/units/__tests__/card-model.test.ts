import { describe, expect, it } from 'vitest';

import { unitCardModel } from '../card-model';

import type { Unit } from '@/types/units';

const unit = (over: Partial<Unit> = {}): Unit => ({
    id: 'u1',
    campaignId: 'c1',
    name: 'Goblin',
    raceId: null,
    level: 1,
    strength: 8,
    dexterity: 14,
    constitution: 10,
    intelligence: 10,
    wisdom: 8,
    charisma: 8,
    armorClass: 13,
    initiative: 2,
    speed: 30,
    gridSize: 1,
    maxHp: 7,
    proficiencyBonus: 2,
    minTargets: 1,
    maxTargets: 1,
    attacks: [],
    immunities: [],
    knownSpells: [],
    avatar: null,
    cr: 0.25,
    xp: 50,
    ...over,
});

describe('unitCardModel', () => {
    it('maps the goblin basics', () => {
        const m = unitCardModel(unit());

        expect(m.hp).toBe(7);
        expect(m.ac).toBe(13);
        expect(m.stats.cr).toBe('1/4');
        expect(m.stats.xp).toBe(50);
        expect(m.abilities.find(a => a.key === 'dexterity')).toMatchObject({
            mod: 2,
            high: true,
        });
        expect(m.abilities.find(a => a.key === 'strength')).toMatchObject({
            mod: -1,
            high: false,
        });
    });

    it('nulls missing cr, xp and passive perception', () => {
        const m = unitCardModel(unit({ cr: null, xp: undefined }));

        expect(m.stats.cr).toBeNull();
        expect(m.stats.xp).toBeNull();
        expect(m.stats.passivePerception).toBeNull();
    });

    it('reads passive perception from the statblock', () => {
        const m = unitCardModel(unit({ statblock: { senses: { passivePerception: 11 } } }));

        expect(m.stats.passivePerception).toBe(11);
    });

    it('tolerates a non-array attacks field', () => {
        const m = unitCardModel(unit({ attacks: undefined as unknown as Unit['attacks'] }));

        expect(m.actions).toEqual([]);
    });

    it('marks ranged attacks', () => {
        const m = unitCardModel(
            unit({
                attacks: [
                    { name: 'Bow', type: 'ranged', attackBonus: 4, damageType: 'piercing', damageDice: '1d6', range: '80/320' },
                ],
            })
        );

        expect(m.actions[0]).toMatchObject({ kind: 'ranged', toHit: 4, range: '80/320' });
    });

    it('detects magic from knownSpells or spellcasting', () => {
        expect(unitCardModel(unit({ knownSpells: ['a'] })).hasMagic).toBe(true);
        expect(
            unitCardModel(unit({ spellcasting: { spells: [{ spellId: 'x' }] } })).hasMagic
        ).toBe(true);
        expect(unitCardModel(unit()).hasMagic).toBe(false);
    });
});
