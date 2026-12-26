import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { parseRules } from '@/lib/utils/rules/schema';

const condition = (key: string, extra: object = {}) => ({
    key: `custom:${key}`,
    name: key,
    description: '',
    markers: [],
    ...extra,
});

describe('a stored list of the rules with an unreadable entry', () => {
    it('keeps the other custom conditions', () => {
        const rules = parseRules({
            system: { key: 'dnd5e' },
            conditions: {
                custom: [
                    condition('a', { markers: ['gone'] }),
                    condition('b'),
                    { key: 'nope' },
                ],
            },
        });

        expect(rules.conditions.custom).toEqual([
            condition('a'),
            condition('b'),
        ]);
    });

    it('keeps the other unit group appearances', () => {
        const rules = parseRules({
            system: { key: 'dnd5e' },
            encounters: {
                unitGroups: { Orcs: { name: 'Greenskins' }, Elves: 'gone' },
            },
        });

        expect(Object.keys(rules.encounters.unitGroups ?? {})).toEqual([
            'Orcs',
        ]);
    });
});
