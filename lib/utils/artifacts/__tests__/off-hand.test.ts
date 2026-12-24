import { describe, expect, it } from 'vitest';

import {
    bareD20Rules,
    dnd5eRules,
} from '@/lib/__tests__/helpers/dnd5e-modules';
import { fitsSecondHand } from '@/lib/utils/artifacts/off-hand';
import type { Ruleset } from '@/lib/utils/rules/schema';

const dagger = {
    slot: 'weapon',
    modifiers: [{ type: 'traits', value: 'light,finesse' }],
};

const withClasses = (rules: Ruleset, enabled = true): Ruleset => ({
    ...rules,
    classes: { ...rules.classes, enabled },
});

const rules = withClasses(dnd5eRules());

describe('fitsSecondHand', () => {
    it('a light weapon fits the shield cell in a campaign with classes', () => {
        expect(fitsSecondHand(dagger, rules)).toBe(true);
    });

    it('nothing fits with the classes off or before the rules load', () => {
        expect(fitsSecondHand(dagger, withClasses(rules, false))).toBe(false);
        expect(fitsSecondHand(dagger, undefined)).toBe(false);
    });

    it('nothing fits without the off-hand module', () => {
        expect(fitsSecondHand(dagger, withClasses(bareD20Rules()))).toBe(false);
    });

    it.each([
        [
            'a two-handed weapon',
            {
                slot: 'weapon',
                modifiers: [{ type: 'traits', value: 'twoHanded' }],
            },
        ],
        ['a weapon without traits', { slot: 'weapon' }],
        ['a shield', { ...dagger, slot: 'shield' }],
        ['a ranged weapon', { ...dagger, slot: 'range_weapon' }],
    ])('%s does not fit', (_, item) => {
        expect(fitsSecondHand(item, rules)).toBe(false);
    });
});
