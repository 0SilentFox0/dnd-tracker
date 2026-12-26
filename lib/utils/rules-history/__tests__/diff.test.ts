import { describe, expect, it } from 'vitest';

import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { withModule } from '@/lib/utils/rules/systems/catalog';
import { changedPaths, diffRules } from '@/lib/utils/rules-history/diff';

const base = { system: { key: 'dnd5e' } };

const rules = (patch: Record<string, unknown> = {}): Ruleset =>
    parseRules({ ...base, ...patch });

const condition = (slug: string, name: string) => ({
    key: `custom:${slug}`,
    name,
    description: '',
    markers: [],
});

const withConditions = (...custom: unknown[]) =>
    rules({ conditions: { custom } });

describe('diffRules', () => {
    it('reports a switch', () => {
        expect(
            diffRules(rules(), rules({ criticals: { effects: false } }))
        ).toEqual([
            {
                section: 'criticals',
                item: 'effects',
                kind: 'toggle',
                before: true,
                after: false,
            },
        ]);
    });

    it('reports a number', () => {
        expect(
            diffRules(rules(), rules({ criticals: { critOn: 19 } }))
        ).toEqual([
            {
                section: 'criticals',
                item: 'critOn',
                kind: 'number',
                before: 20,
                after: 19,
            },
        ]);
    });

    it('names added, removed and renamed entries of a list', () => {
        const before = withConditions(
            condition('a', 'Втома'),
            condition('b', 'Сон')
        );

        const after = withConditions(
            condition('b', 'Дрімота'),
            condition('c', 'Прокляття')
        );

        expect(diffRules(before, after)).toEqual([
            {
                section: 'conditions',
                item: 'custom',
                kind: 'list',
                added: ['Прокляття'],
                removed: ['Втома'],
                edited: ['Дрімота'],
            },
        ]);
    });

    it('treats an empty list and an absent one as equal', () => {
        expect(diffRules(rules(), withConditions())).toEqual([]);
    });

    it('a choice is just "changed"', () => {
        const [roll, fixed] = ['roll', 'static'].map((mode) =>
            rules({ initiative: { mode } })
        );

        expect(diffRules(roll, fixed)).toEqual([
            { section: 'initiative', item: 'mode', kind: 'other' },
        ]);
    });

    it('a number that one side lacks is "changed"', () => {
        const before = rules();

        const after = rules();

        delete (after.criticals as Partial<Ruleset['criticals']>).critOn;

        expect(diffRules(before, after)).toEqual([
            { section: 'criticals', item: 'critOn', kind: 'other' },
        ]);
    });

    it('ignores the section of a module that is off', () => {
        const before = rules();

        const after = {
            ...before,
            heroScaling: { hpBaseLevels: 9 },
        } as unknown as Ruleset;

        expect(diffRules(before, after)).toEqual([]);
    });

    it('lists the module that was switched on and its sections', () => {
        const before = rules();

        const after = rules({
            system: withModule(base.system, 'heroscaling', true),
        });

        const changes = diffRules(before, {
            ...after,
            heroScaling: {
                ...after.heroScaling,
                hpBaseLevels: after.heroScaling.hpBaseLevels + 1,
            },
        });

        expect(changes[0]).toEqual({
            section: 'system',
            item: 'modules',
            kind: 'list',
            added: ['heroscaling'],
            removed: [],
            edited: [],
        });
        expect(changes).toContainEqual(
            expect.objectContaining({
                section: 'heroScaling',
                item: 'hpBaseLevels',
            })
        );
    });

    it('marks a change of the system key', () => {
        expect(
            diffRules(rules(), rules({ system: { key: 'homm' } }))[0]
        ).toEqual({ section: 'system', item: 'key', kind: 'other' });
    });

    it('does not depend on the order of object keys', () => {
        const shuffled = Object.fromEntries(
            Object.entries(rules()).reverse()
        ) as Ruleset;

        expect(diffRules(rules(), shuffled)).toEqual([]);
    });

    it('builds the paths of changed items', () => {
        expect(
            changedPaths(
                diffRules(rules(), rules({ criticals: { critOn: 19 } }))
            )
        ).toEqual(['criticals.critOn']);
    });

    it('names an unnamed ready mechanic by its translation key', () => {
        const counter = READY_MECHANICS.counterBlow.build(rules());

        expect(
            diffRules(
                rules(),
                rules({
                    customMechanics: {
                        list: [counter],
                        seeded: ['counterBlow'],
                    },
                })
            )
        ).toEqual([
            {
                section: 'customMechanics',
                item: 'list',
                kind: 'list',
                added: [{ message: 'rules.readyMechanics.counterBlow.name' }],
                removed: [],
                edited: [],
            },
        ]);
    });

    it('ignores the marks of the mechanics already given', () => {
        expect(
            diffRules(
                rules(),
                rules({
                    customMechanics: { list: [], seeded: ['counterBlow'] },
                })
            )
        ).toEqual([]);
    });
});
