import { describe, expect, it } from 'vitest';

import { pickedAdvanceKey } from '@/systems/wfrp/rules/skills/pick';

describe('pickedAdvanceKey', () => {
    it.each([
        ['no skill', '', '', null],
        ['unknown skill', 'nope', '', null],
        ['a skill without specialisations', 'heal', '', 'heal'],
        ['a fixed list without a choice', 'melee', '', null],
        ['a fixed list, known', 'melee', 'basic', 'melee:basic'],
        ['a fixed list, unknown', 'melee', 'spoon', null],
        ['free text without a value', 'lore', '  ', null],
        [
            'free text, trimmed and lowered',
            'lore',
            ' Reikland ',
            'lore:reikland',
        ],
        ['free text with a bad character', 'lore', 'two words', null],
    ])('%s', (_name, skill, spec, key) =>
        expect(pickedAdvanceKey(skill, spec)).toBe(key)
    );

    it.each([
        ['melee', '', 'melee'],
        ['lore', ' ', 'lore'],
        ['melee', 'spoon', null],
        ['lore', 'two words', null],
    ])('any specialisation: %s "%s"', (skill, spec, key) =>
        expect(pickedAdvanceKey(skill, spec, { anySpec: true })).toBe(key)
    );
});
