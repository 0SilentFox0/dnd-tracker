import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { CharacterType } from '@/lib/constants/characters';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { refreshFromSource } from '@/lib/utils/battle/participant/sources/refresh-from-source';
import { parseRules } from '@/lib/utils/rules/schema';
import type { IngredientStock } from '@/types/battle/participant-state';

const character = {
    id: 'ch1',
    campaignId: 'c1',
    name: 'Герой',
    race: 'Людина',
    class: 'Воїн',
    level: 5,
    strength: 12,
    dexterity: 14,
    constitution: 14,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 12,
    speed: 30,
    initiative: 0,
    morale: 0,
    controlledBy: 'u1',
    immunities: [],
    knownSpells: [],
    equipment: {},
    skillTreeProgress: {},
    personalSkillId: null,
    archetype: 'warrior',
    classes: [],
    inventory: {
        equipped: {},
        stash: [],
        attuned: [],
        gold: 10,
        silver: 0,
        copper: 0,
        items: [{ id: 'd1', name: 'Diamond', quantity: 2, worthGp: 50 }],
    },
};

const build = (rules: object, hero: object = character) => {
    const context = {
        ext: {},
        spells: [],
        allSkills: [],
        racesByName: { Людина: null },
        campaign: { maxLevel: 20, dmUserIds: ['dm-user', 'co-dm'] },
        skillsById: {},
        artifactsById: {},
        rules: parseRules({ system: { key: 'homm' }, ...rules }),
    } as never;

    return createBattleParticipantFromCharacter(
        hero as never,
        'b1',
        ParticipantSide.ALLY,
        undefined,
        context
    );
};

describe('hero ingredient stock', () => {
    it('is built from the inventory only when spellIngredients is enabled', async () => {
        const on = await build({ spellIngredients: { enabled: true } });

        expect(on.battleData.ingredientStock).toEqual({
            items: [
                {
                    id: 'd1',
                    key: 'diamond',
                    name: 'Diamond',
                    worthGp: 50,
                    qty: 2,
                    used: 0,
                },
            ],
            purseCp: 1000,
            usedCp: 0,
        });
        expect((await build({})).battleData.ingredientStock).toBeUndefined();
    });

    it('gives a hero with no items and no money an empty stock, even without an inventory row', async () => {
        const empty = { items: [], purseCp: 0, usedCp: 0 };

        const rules = { spellIngredients: { enabled: true } };

        expect(
            (
                await build(rules, {
                    ...character,
                    inventory: { ...character.inventory, items: [], gold: 0 },
                })
            ).battleData.ingredientStock
        ).toEqual(empty);
        expect(
            (await build(rules, { ...character, inventory: null })).battleData
                .ingredientStock
        ).toEqual(empty);
    });

    it('skips DM-controlled characters and omits the purse when autoPay is off', async () => {
        const rules = { spellIngredients: { enabled: true } };

        expect(
            (await build(rules, { ...character, controlledBy: 'dm' }))
                .battleData.ingredientStock
        ).toBeUndefined();
        expect(
            (await build(rules, { ...character, controlledBy: null }))
                .battleData.ingredientStock
        ).toBeUndefined();
        expect(
            (
                await build({
                    spellIngredients: { enabled: true, autoPay: false },
                })
            ).battleData.ingredientStock?.purseCp
        ).toBe(0);
    });

    it.each([
        ['an NPC hero of a DM', CharacterType.NPC_HERO, 'co-dm', false],
        ['an NPC hero a player holds', CharacterType.NPC_HERO, 'u1', true],
        ["a DM's own player hero", CharacterType.PLAYER, 'dm-user', true],
    ])(
        '%s (%s of %s) pays with ingredients: %s',
        async (_name, type, controlledBy, pays) => {
            const { battleData } = await build(
                { spellIngredients: { enabled: true } },
                { ...character, type, controlledBy }
            );

            expect(!!battleData.ingredientStock).toBe(pays);
        }
    );

    it('refreshFromSource keeps used and usedCp, takes fresh quantities', async () => {
        const fresh = await build({ spellIngredients: { enabled: true } });

        const spent: IngredientStock = {
            items: [
                {
                    id: 'd1',
                    key: 'diamond',
                    name: 'Diamond',
                    worthGp: 50,
                    qty: 5,
                    used: 4,
                },
            ],
            purseCp: 1000,
            usedCp: 300,
        };

        const live = {
            ...fresh,
            battleData: { ...fresh.battleData, ingredientStock: spent },
        };

        expect(
            refreshFromSource(live, fresh).battleData.ingredientStock
        ).toEqual({
            items: [
                {
                    id: 'd1',
                    key: 'diamond',
                    name: 'Diamond',
                    worthGp: 50,
                    qty: 2,
                    used: 2,
                },
            ],
            purseCp: 1000,
            usedCp: 300,
        });
    });
});
