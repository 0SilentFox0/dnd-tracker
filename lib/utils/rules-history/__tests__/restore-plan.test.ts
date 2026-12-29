import { describe, expect, it } from 'vitest';

import stored from './fixtures/stored-versions.json';

import { withModule } from '@/lib/utils/rules/systems/catalog';
import {
    planRestore,
    vanishingConditions,
} from '@/lib/utils/rules-history/restore-plan';

const system = { key: 'dnd5e' };

const condition = (slug: string, name = slug) => ({
    key: `custom:${slug}`,
    name,
    description: '',
    markers: [],
});

const withConditions = (...custom: unknown[]) => ({
    system,
    conditions: { custom },
});

const free = {
    systemLocked: false,
    hasCharacters: false,
    inBattle: false,
};

const plan = (
    current: unknown,
    target: unknown,
    opts: { used?: string[]; facts?: Partial<typeof free> } = {}
) =>
    planRestore({
        current,
        target,
        usedConditions: new Set((opts.used ?? []).map((s) => `custom:${s}`)),
        facts: { ...free, ...opts.facts },
    });

describe('planRestore', () => {
    it('gives the raw target and what it changes', () => {
        const target = { system, criticals: { critOn: 19 } };

        const result = plan({ system }, target);

        expect(result).toMatchObject({ blocked: null, warnings: [] });
        expect(result.next).toEqual(target);
        expect(result.changes).toEqual([
            expect.objectContaining({ item: 'critOn', after: 19 }),
        ]);
    });

    it('keeps a disabled section and an unknown field of the target', () => {
        const target = {
            system,
            heroScaling: { hpBaseLevels: 7 },
            fromTheFuture: { on: true },
        };

        expect(plan({ system }, target).next).toEqual(target);
    });

    it('lists the conditions that would vanish', () => {
        expect(
            vanishingConditions(
                withConditions(condition('a', 'Втома'), condition('b')),
                withConditions(condition('b'))
            )
        ).toEqual([{ key: 'custom:a', name: 'Втома' }]);
    });

    it('keeps a used condition and says so', () => {
        const result = plan(
            withConditions(condition('a', 'Прокляття'), condition('b', 'Сон')),
            { system },
            { used: ['a'] }
        );

        expect(result.warnings).toEqual([
            { code: 'conditionsKept', names: ['Прокляття'] },
        ]);
        expect(result.next).toEqual(
            withConditions(condition('a', 'Прокляття'))
        );
        expect(result.changes).toEqual([
            expect.objectContaining({ item: 'custom', removed: ['Сон'] }),
        ]);
    });

    it('cannot keep more than fifty conditions', () => {
        const full = Array.from({ length: 50 }, (_, i) => condition(`c${i}`));

        const result = plan(
            withConditions(condition('a')),
            withConditions(...full),
            { used: ['a'] }
        );

        expect(result.blocked).toBe('conditionsLimit');
        expect(result.changes).toEqual([
            expect.objectContaining({ item: 'custom', removed: [] }),
        ]);
    });

    it('warns that heroes are recalculated', () => {
        const target = { system: withModule(system, 'heroscaling', true) };

        const heroes = { facts: { hasCharacters: true } };

        expect(plan({ system }, target, heroes).warnings).toEqual([
            { code: 'heroesRecalculated', modules: ['heroscaling'] },
        ]);
        expect(plan({ system }, target).warnings).toEqual([]);
    });

    it('does not change the modules during a battle', () => {
        const facts = { facts: { inBattle: true } };

        expect(
            plan(
                { system },
                { system: withModule(system, 'heroscaling', true) },
                facts
            ).blocked
        ).toBe('modulesInBattle');
        expect(
            plan({ system }, { system, criticals: { critOn: 19 } }, facts)
                .blocked
        ).toBeNull();
    });

    it('does not change the system of a campaign with content', () => {
        const target = { system: { key: 'homm' } };

        const locked = { facts: { systemLocked: true } };

        expect(plan({ system }, target, locked).blocked).toBe('systemLocked');
        expect(plan({ system }, target).blocked).toBeNull();
        expect(plan({ system }, { system }, locked).blocked).toBeNull();
    });

    it('keeps the current modules when the old set is no longer valid', () => {
        const current = { system: withModule(system, 'heroscaling', true) };

        const result = plan(current, {
            system: { key: 'dnd5e', modules: ['gone'] },
            criticals: { critOn: 19 },
        });

        expect(result.warnings).toEqual([{ code: 'modulesKept' }]);
        expect(result.next?.system).toEqual(current.system);
        expect(result.blocked).toBeNull();
    });

    it('skips a retired module silently', () => {
        const target = { system: { key: 'dnd5e', modules: ['unitstacks'] } };

        expect(plan({ system }, target).warnings).toEqual([]);
    });

    it.each([
        { system: { key: 'gurps' } },
        { system: { key: 'homm', modules: ['gone'] } },
        {},
    ])('cannot read %j', (target) => {
        expect(plan({ system }, target)).toEqual({
            next: null,
            changes: [],
            warnings: [],
            blocked: 'unreadable',
        });
    });

    it.each(Object.entries(stored))('reads the old version %s', (_, target) => {
        const result = plan({ system }, target);

        expect(result.blocked).toBeNull();
        expect(result.next).toEqual(target);
    });

    it('names the mechanics whose module the result does not play', () => {
        const target = {
            system: { key: 'dnd5e', modules: ['gone'] },
            customMechanics: {
                list: [
                    {
                        id: 'm',
                        name: 'Rally',
                        enabled: true,
                        appliesTo: 'all',
                        ability: {
                            id: 'a',
                            name: 'Rally',
                            trigger: { event: 'turnStart' },
                            effects: [{ kind: 'stabilize' }],
                        },
                    },
                ],
            },
        };

        const bare = { key: 'dnd5e', modules: [] };

        expect(plan({ system: bare }, target).warnings).toEqual([
            { code: 'modulesKept' },
            { code: 'mechanicsOff', names: ['Rally'] },
        ]);
    });
});

describe('planRestore and the payment of spells', () => {
    const toMana = { system, magicLayers: { payment: 'mana' } };

    const heroes = { facts: { hasCharacters: true } };

    it('lets another payment pass, the heroes are converted', () => {
        expect(plan({ system }, toMana, heroes).blocked).toBeNull();
    });

    it('waits for the battle while there are heroes', () => {
        const facts = { facts: { hasCharacters: true, inBattle: true } };

        expect(plan({ system }, toMana, facts).blocked).toBe(
            'paymentInBattle'
        );
        expect(plan(toMana, toMana, facts).blocked).toBeNull();
        expect(
            plan({ system }, toMana, { facts: { inBattle: true } }).blocked
        ).toBeNull();
    });
});
