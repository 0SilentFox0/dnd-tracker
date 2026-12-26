import { describe, expect, it } from 'vitest';

import { unitCardModel } from '../card-model';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { Unit } from '@/types/content/units';

const d20 = ruleSystemOf(DEFAULT_RULES);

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
        const m = unitCardModel(unit(), d20);

        expect(m.hp).toBe(7);
        expect(m.hpName).toBeNull();
        expect(m.ac).toBe(13);
        expect(m.level).toBe(1);
        expect(m.stats).toMatchObject({ initiative: 2, speed: 30 });
        expect(m.move).toBeUndefined();
        expect(m.stats.cr).toBe('1/4');
        expect(m.stats.xp).toBe(50);
        expect(m.scores.map((s) => s.key)).toEqual([
            'strength',
            'dexterity',
            'constitution',
            'intelligence',
            'wisdom',
            'charisma',
        ]);
        expect(m.scores.find((s) => s.key === 'dexterity')).toMatchObject({
            value: 14,
            mod: 2,
            high: true,
        });
        expect(m.scores.find((s) => s.key === 'strength')).toMatchObject({
            mod: -1,
            high: false,
        });
    });

    it('shows nothing of a system before the system is known', () => {
        expect(unitCardModel(unit())).toMatchObject({
            hp: 7,
            level: null,
            ac: null,
            scores: [],
            stats: { initiative: null, speed: null, cr: null, xp: null },
        });
    });

    it('nulls missing cr, xp and passive perception', () => {
        const m = unitCardModel(unit({ cr: null, xp: undefined }), d20);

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
