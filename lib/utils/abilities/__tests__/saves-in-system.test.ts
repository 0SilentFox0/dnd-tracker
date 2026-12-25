import { describe, expect, it } from 'vitest';

import { needsSaves, saveKeysOf } from '@/lib/utils/abilities/saves-in-system';
import { hasSaves } from '@/lib/utils/rules/saves';

describe('hasSaves', () => {
    it('is asked from the base of the composition', () => {
        for (const key of ['d20', 'dnd5e', 'homm'])
            expect(hasSaves({ system: { key } }), key).toBe(true);

        expect(hasSaves({ system: { key: 'wfrp' } })).toBe(false);
        expect(
            hasSaves({ system: { key: 'wfrp', modules: ['wfrpmagic'] } })
        ).toBe(false);
    });
});

describe('saveKeysOf', () => {
    const save = { ability: 'dexterity', dc: 13 };

    it.each([
        ['the initial save of an ability', { effects: [], save }, 'save'],
        ['the check of a spell', { resolution: { kind: 'save' } }, 'save'],
        [
            'a trigger of a zone',
            { targeting: { zone: { onEnter: { save, effects: [] } } } },
            'save',
        ],
        [
            'a condition that ends by a save',
            { effects: [{ kind: 'applyCondition', saveEnds: save }] },
            'saveEnds',
        ],
        [
            'a condition cured by a save',
            { effects: [{ kind: 'applyCondition', cureSave: 'wisdom' }] },
            'cureSave',
        ],
        ['a repeat save', { effects: [{ kind: 'repeatSave' }] }, 'repeatSave'],
        [
            'an advantage on saves in a branch',
            {
                effects: [
                    {
                        kind: 'when',
                        then: [{ kind: 'flag', flag: 'saveAdvantage' }],
                    },
                ],
            },
            'saveAdvantage',
        ],
        [
            'a bonus to saves',
            { effects: [{ kind: 'modifyStat', stat: 'savingThrow' }] },
            'savingThrow',
        ],
        [
            'a trigger on a save',
            { trigger: { event: 'saveResolved' }, effects: [] },
            'saveResolved',
        ],
        [
            'a condition on the result of a save',
            { condition: { type: 'not', condition: { type: 'saveResult' } } },
            'saveResult',
        ],
        [
            'damage on a failed save',
            { effects: [{ kind: 'dot', tick: 'failedSave' }] },
            'failedSave',
        ],
    ])('finds %s', (_name, value, key) => {
        expect(saveKeysOf([value])).toEqual([key]);
        expect(needsSaves(key)).toBe(true);
    });

    it('leaves alone what rolls no save', () => {
        expect(
            saveKeysOf([
                {
                    name: 'save',
                    description: 'saveEnds',
                    save: undefined,
                    trigger: { event: 'action' },
                    effects: [
                        { kind: 'heal', amount: 3 },
                        { kind: 'applyCondition', condition: 'custom:x' },
                    ],
                },
            ])
        ).toEqual([]);
        expect(needsSaves('heal')).toBe(false);
    });
});
