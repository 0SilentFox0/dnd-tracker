import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
    allSections,
    defaultRulesFor,
    sectionsOfSystem,
    validateSections,
} from '../section-registry';
import {
    extendSection,
    getRule,
    mergeContributions,
    parseSection,
    type RulesItem,
    type RulesSection,
    setRule,
} from '../sections';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { composition } from '@/lib/utils/rules/systems/catalog';
import { CompositionError } from '@/lib/utils/rules/systems/composition/compose';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';

const item = <T>(schema: z.ZodType<T>, def: T): RulesItem<T> => ({
    schema,
    default: def,
});

const section = (
    owner: string,
    items: Record<string, RulesItem>
): RulesSection => ({ owner, mechanic: true, items });

describe('sectionsOf', () => {
    it('dnd5e + heroscaling module sees section heroScaling, without the module it does not', () => {
        expect(
            sectionsOfSystem({ key: 'dnd5e', modules: ['heroscaling'] })
                .heroScaling
        ).toBeDefined();
        expect(
            sectionsOfSystem({ key: 'dnd5e', modules: [] }).heroScaling
        ).toBeUndefined();
    });

    it('wfrp has tables and advancement but no d20 sections', () => {
        const names = Object.keys(sectionsOfSystem({ key: 'wfrp' }));

        expect(names).toEqual(
            expect.arrayContaining([
                'tables',
                'advancement',
                'system',
                'outOfCombat',
            ])
        );
        expect(names).not.toContain('criticals');
    });

    it('homm preset gets deathSaves and heroScaling', () => {
        const sections = sectionsOfSystem({ key: 'homm' });

        expect(Object.keys(sections)).toEqual(
            expect.arrayContaining(['deathSaves', 'heroScaling'])
        );
    });

    it('allSections covers every legacy section', () => {
        expect(Object.keys(allSections()).sort()).toEqual(
            [
                'advancement',
                'actions',
                'classes',
                'concentration',
                'conditions',
                'criticals',
                'customMechanics',
                'deathSaves',
                'defaultAttacks',
                'edition',
                'encounters',
                'formulas',
                'heroScaling',
                'initiative',
                'items',
                'magicLayers',
                'outOfCombat',
                'saves',
                'scales',
                'spellIngredients',
                'system',
                'tables',
            ].sort()
        );
    });
});

describe('path collisions', () => {
    const a = {
        id: 'a',
        contribution: {
            sections: { x: section('a', { v: item(z.number(), 1) }) },
        },
    };

    it('two owners of one section fail', () => {
        expect(() =>
            mergeContributions([
                a,
                {
                    id: 'b',
                    contribution: { sections: { x: section('b', {}) } },
                },
            ])
        ).toThrow(CompositionError);
    });

    it('two modules adding the same item fail', () => {
        const ext = (id: string) => ({
            id,
            contribution: { extend: { x: { w: item(z.number(), 0) } } },
        });

        expect(() => mergeContributions([a, ext('b'), ext('c')])).toThrow(
            CompositionError
        );
    });

    it('extending a missing section fails', () => {
        expect(() =>
            mergeContributions([
                { id: 'b', contribution: { extend: { nope: {} } } },
            ])
        ).toThrow(CompositionError);
    });

    it('extendSection rejects an existing item', () => {
        expect(() =>
            extendSection(section('a', { v: item(z.number(), 1) }), {
                v: item(z.number(), 2),
            })
        ).toThrow(CompositionError);
    });
});

describe('getRule / setRule', () => {
    it('reads nested values and returns undefined for missing paths', () => {
        expect(getRule({ morale: { cap: 4 } }, 'morale.cap')).toBe(4);
        expect(
            getRule({ morale: { cap: 4 } }, 'morale.nope.deeper')
        ).toBeUndefined();
        expect(getRule(null, 'morale.cap')).toBeUndefined();
    });

    it('sets immutably, keeping siblings', () => {
        const patch = { morale: { enabled: true } };

        const next = setRule(patch, 'morale.cap', 5);

        expect(next).toEqual({ morale: { enabled: true, cap: 5 } });
        expect(patch).toEqual({ morale: { enabled: true } });
        expect(setRule({}, 'a.b.c', 1)).toEqual({ a: { b: { c: 1 } } });
    });
});

describe('parseSection (per item)', () => {
    const scaling = allSections().heroScaling;

    const defaults = {
        meleeDiceByLevel: null,
        rangedDiceByLevel: null,
        hpBaseLevels: 3,
        hpConCoefficient: 1.5,
    };

    it('a section without one of its items keeps the others and defaults it', () => {
        expect(parseSection(scaling, { hpConCoefficient: 2 })).toEqual({
            ...defaults,
            hpConCoefficient: 2,
        });
    });

    it('an invalid item falls back to its own default only', () => {
        expect(
            parseSection(scaling, { hpConCoefficient: 2, hpBaseLevels: 99 })
        ).toEqual({ ...defaults, hpConCoefficient: 2 });
    });

    it('extra sub-keys do not fail the section', () => {
        expect(parseSection(scaling, { hpBaseLevels: 5, bogus: 1 })).toEqual({
            ...defaults,
            hpBaseLevels: 5,
        });
    });

    it('a scalar item with upgrade reads the old shape', () => {
        const upgradable = section('t', {
            size: {
                schema: z.object({ w: z.number() }),
                default: { w: 1 },
                upgrade: (old) =>
                    typeof old === 'number' ? { w: old } : undefined,
            },
        });

        expect(parseSection(upgradable, { size: 7 })).toEqual({
            size: { w: 7 },
        });
        expect(parseSection(upgradable, { size: 'x' })).toEqual({
            size: { w: 1 },
        });
        expect(parseSection(upgradable, {})).toEqual({ size: { w: 1 } });
    });

    it('legacy retaliation and opportunity keys with the modules off do not break actions', () => {
        const actions = sectionsOfSystem({ key: 'dnd5e', modules: [] }).actions;

        expect(
            parseSection(actions, {
                enabled: true,
                opportunityAttacks: false,
                retaliation: false,
                variant: '2024',
            })
        ).toEqual({ enabled: true, variant: '2024' });
    });

    it('a failing refine falls back to the section defaults', () => {
        const initiative = allSections().initiative;

        expect(
            parseSection(initiative, { heroMin: 30, heroMax: 5, mode: 'roll' })
        ).toEqual({ heroMin: 10, heroMax: 16, mode: 'static' });
    });

    it('an optional item without a value stays absent', () => {
        expect(parseSection(allSections().encounters, {})).toEqual({
            balance: 'fair',
            edition: '2014',
            autoXp: false,
        });
    });
});

describe('validateSections', () => {
    it('real compositions have no section collisions', () => {
        for (const key of ['dnd5e', 'homm', 'wfrp'])
            expect(validateSections(composition({ key }))).toEqual([]);
    });

    it('reports a collision as a composition issue instead of throwing', () => {
        const clash = {
            sections: { morale: { owner: 'x', mechanic: true, items: {} } },
        };

        const c = composition({ key: 'homm' });

        const issues = validateSections(
            c,
            Object.fromEntries([c.base, ...c.modules].map((id) => [id, clash]))
        );

        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe('sectionCollision');
    });
});

describe('defaultRulesFor', () => {
    it('wfrp carries the advancement defaults owned by its section', () => {
        expect(defaultRulesFor({ key: 'wfrp' }).advancement).toEqual(
            DEFAULT_ADVANCEMENT_RULES
        );
    });

    it('dnd5e: core defaults unchanged, system kept', () => {
        const rules = defaultRulesFor({ key: 'dnd5e' });

        expect(rules).toEqual({
            ...DEFAULT_RULES,
            actions: {
                ...DEFAULT_RULES.actions,
                opportunityAttacks: true,
            },
            advancement: DEFAULT_ADVANCEMENT_RULES,
            edition: { preset: 'legacy' },
            system: { key: 'dnd5e' },
        });
    });
});
