import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import heroesHomm from '@/data/templates/heroes-homm/rules.json';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { mergeRules, parseRules } from '@/lib/utils/rules/schema';

const ALL = ['counterBlow', 'courage', 'panic', 'opportunity'].map((ready) => ({
    ready,
    enabled: true,
}));

const SEEDED = ALL.map((m) => m.ready);

const switched = (from: object, system: object) => {
    const result = mergeRules(
        parseRules(from),
        { system: system as never },
        from
    );

    if (!result.ok) throw new Error('rejected');

    return parseRules(result.stored);
};

describe('a campaign that takes the homm preset now', () => {
    it('is created with the ready mechanic, not as one whose DM removed it', () => {
        const stored = initialRules({ key: 'homm' });

        expect(parseRules(stored).customMechanics).toMatchObject({
            list: ALL,
            seeded: SEEDED,
        });
    });

    it.each([
        ['without a module list', { key: 'homm' }],
        ['with one', { key: 'homm', modules: ['lair'] }],
    ])('gets it on a system change %s', (_, system) => {
        const rules = switched({ system: { key: 'dnd5e' } }, system);

        expect(rules.customMechanics.list).toHaveLength(ALL.length);
        expect(rules.customMechanics.list).toEqual(
            expect.arrayContaining(ALL.map((m) => expect.objectContaining(m)))
        );
    });

    it('gives a new dnd5e campaign its own mechanic only', () => {
        const stored = initialRules({ key: 'dnd5e' });

        expect(parseRules(stored).customMechanics).toMatchObject({
            list: [{ ready: 'opportunity', enabled: true }],
            seeded: ['opportunity'],
        });
    });

    it('reads the published pack that still lists the old switch', () => {
        expect(parseRules(heroesHomm).customMechanics.list).toMatchObject(ALL);
    });
});
