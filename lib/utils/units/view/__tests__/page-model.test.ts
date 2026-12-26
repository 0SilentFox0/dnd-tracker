import { describe, expect, it } from 'vitest';

import { unitPageModel } from '../page-model';

import type { Ability } from '@/lib/utils/abilities/schema';
import type { Unit } from '@/types/content/units';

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
    ...over,
});

const ability = (id: string, over: Record<string, unknown> = {}) =>
    ({
        id,
        name: id,
        trigger: { event: 'passive' },
        effects: [{ kind: 'modifyStat', stat: 'armor', flat: 1 }],
        ...over,
    }) as unknown as Ability;

describe('unitPageModel', () => {
    it('handles a unit without statblock data', () => {
        const m = unitPageModel(unit());

        expect(m.facts.saves).toEqual([]);
        expect(m.facts.senses).toEqual({ list: [], passivePerception: null });
        expect(m.facts.movement).toEqual({ list: [], hover: false });
        expect(m.facts.languages).toBeNull();
        expect(m.traits).toEqual([]);
        expect(m.legendary).toBeNull();
        expect(m.magic).toBeNull();
    });

    it('computes saving throws with proficiency', () => {
        const m = unitPageModel(
            unit({
                saveProficiencies: ['wisdom', 'dexterity'],
                proficiencyBonus: 3,
            })
        );

        expect(m.facts.saves[0]).toEqual({ key: 'dexterity', mod: 5 });
        expect(m.facts.saves).toHaveLength(2);
    });

    it('maps senses and movement', () => {
        const m = unitPageModel(
            unit({
                statblock: {
                    senses: { darkvision: 60, passivePerception: 12 },
                    movement: { fly: 30, hover: true },
                },
            })
        );

        expect(m.facts.senses.list).toEqual([{ key: 'darkvision', value: 60 }]);
        expect(m.facts.senses.passivePerception).toBe(12);
        expect(m.facts.movement.list).toEqual([{ key: 'fly', value: 30 }]);
        expect(m.facts.movement.hover).toBe(true);
    });

    it('moves legendary-cost abilities out of traits', () => {
        const m = unitPageModel(
            unit({
                legendaryActions: 3,
                abilities: [
                    ability('a'),
                    ability('b', {
                        trigger: { event: 'action' },
                        effects: [{ kind: 'heal', amount: 5 }],
                        limits: { legendaryCost: 2 },
                    }),
                ],
            })
        );

        expect(m.traits).toHaveLength(1);
        expect(m.legendary?.lines[0].legendaryCost).toBe(2);
        expect(
            m.legendary?.lines[0].summary.limits.some(
                (s) => s.key === 'summary.limits.legendary'
            )
        ).toBe(false);
    });

    it('shows the legendary panel for resistances alone', () => {
        const m = unitPageModel(
            unit({ legendaryActions: 0, legendaryResistances: 2 })
        );

        expect(m.legendary).toMatchObject({ actions: 0, resistances: 2 });
    });

    it('skips invalid abilities', () => {
        const m = unitPageModel(
            unit({ abilities: [{ id: 'x', name: 'x' } as unknown as Ability] })
        );

        expect(m.traits).toEqual([]);
    });

    it('collects spells and per-battle uses', () => {
        const m = unitPageModel(
            unit({
                spellcasting: { dc: 15, spells: [{ spellId: 's1', perBattle: 1 }] },
                knownSpells: ['s1', 's2'],
            })
        );

        expect(m.magic).toEqual({
            dc: 15,
            attackBonus: null,
            spellIds: ['s1', 's2'],
            uses: { s1: 1 },
        });
    });
});
