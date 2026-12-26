import { describe, expect, it } from 'vitest';

import { updateInventorySchema } from '../../operations/inventory-schema';

import { ITEM_LIMITS } from '@/lib/constants/content/artifacts';
import { createCharacterSchema } from '@/lib/server/characters/core/input/create-character-schema';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { normalizeItems } from '@/lib/utils/inventory/items';
import type { SpecialItem } from '@/types/characters/inventory';

const CREATE = { name: 'Hero', type: 'player', controlledBy: 'u1' };

const text = 'x'.repeat(30_000);

const many = (n: number) => Array.from({ length: n }, (_, i) => `v${i}`);

const keyed = <T>(n: number, value: T) =>
    Object.fromEntries(many(n).map((k) => [k, value]));

const OVERSIZED: [string, unknown][] = [
    ['class', text],
    ['subclass', text],
    ['race', text],
    ['subrace', text],
    ['alignment', text],
    ['background', text],
    ['controlledBy', text],
    ['personalSkillId', text],
    ['knownSpells', many(5000)],
    ['knownSpells', [text]],
    ['languages', many(500)],
    ['languages', [text]],
    ['immunities', many(500)],
    ['immunities', [text]],
    ['proficiencies', { tools: many(500) }],
    ['proficiencies', { tools: [text] }],
    ['proficiencies', keyed(500, ['a'])],
    ['proficiencies', { [text]: ['a'] }],
    ['savingThrows', keyed(500, true)],
    ['savingThrows', { [text]: true }],
    ['spellSlots', keyed(500, { max: 1, current: 1 })],
    ['spellSlots', { [text]: { max: 1, current: 1 } }],
];

describe('character input limits', () => {
    it.each(OVERSIZED)('%s has an upper bound', (key, value) => {
        expect(updateCharacterSchema.safeParse({ [key]: value }).success).toBe(
            false
        );
        expect(
            createCharacterSchema.safeParse({ ...CREATE, [key]: value }).success
        ).toBe(false);
    });

    it('takes the largest hero the content limits allow', () => {
        const name = 'n'.repeat(100);

        const hero = {
            // twelve classes joined by classesLabel / subclassesLabel
            class: Array.from({ length: 12 }, () => `${name} 20`).join(' / '),
            subclass: Array.from({ length: 12 }, () => name).join(', '),
            race: name,
            subrace: name,
            alignment: name,
            background: 'b'.repeat(20_000),
            avatar: `data:image/webp;base64,${'A'.repeat(1_500_000)}`,
            controlledBy: '0b0e7a5e-3c5f-4b0e-9a57-0c1f1d3b2a11',
            personalSkillId: 'ckq2x7l3v0000abcd1234efgh',
            knownSpells: many(1000),
            languages: many(40),
            immunities: many(40),
            proficiencies: {
                armor: many(20),
                weapons: many(20),
                tools: many(20),
            },
            savingThrows: { strength: true, dexterity: false },
            spellSlots: keyed(10, { max: 4, current: 4 }),
        };

        expect(updateCharacterSchema.safeParse(hero).error).toBeUndefined();
        expect(
            createCharacterSchema.safeParse({ ...CREATE, ...hero }).error
        ).toBeUndefined();
    });
});

describe('inventory input limits', () => {
    const full: Required<SpecialItem> = {
        id: 'item-1',
        name: 'n'.repeat(ITEM_LIMITS.specialName),
        description: 'd'.repeat(5000),
        quantity: ITEM_LIMITS.quantity,
        consumable: true,
        artifactId: 'ckq2x7l3v0000abcd1234efgh',
        parameter: 'fire',
        spellId: 'ckq2x7l3v0000abcd1234efgh',
        worthGp: 300.5,
        ingredient: 'diamond-dust',
    };

    it('keeps every key a stored item can have and drops the rest', () => {
        const parsed = updateInventorySchema.parse({
            items: [{ ...full, junk: text }],
            backpack: [{ name: 'Rope', junk: { deep: text } }],
        });

        expect(normalizeItems([full])).toEqual([full]);
        expect(parsed.items).toEqual([full]);
        expect(parsed.backpack).toEqual([{ name: 'Rope' }]);
    });

    it.each<[string, unknown]>([
        ['items', Array.from({ length: 2000 }, () => ({ name: 'a' }))],
        ['backpack', Array.from({ length: 2000 }, () => ({ name: 'a' }))],
        ['items', [{ name: text }]],
        ['items', [{ name: 'a', description: text }]],
        ['items', [{ name: 'a', artifactId: text }]],
        ['equipped', keyed(500, 'a')],
        ['equipped', { head: text }],
        ['equipped', { [text]: 'a' }],
        ['equipSlot', { slot: 'head', artifactId: text }],
        ['equipSlot', { slot: text, artifactId: null }],
        ['gold', 10_000_000_000],
    ])('%s has an upper bound', (key, value) => {
        expect(updateInventorySchema.safeParse({ [key]: value }).success).toBe(
            false
        );
    });
});
