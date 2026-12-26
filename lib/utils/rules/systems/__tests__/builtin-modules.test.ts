import { describe, expect, it } from 'vitest';

import {
    composition,
    contentKindsOf,
    listableModules,
    missingFixed,
    MODULE_ID_RE,
    moduleChange,
    moduleToggles,
    storedModules,
    type SystemSelection,
    unknownIds,
    withModule,
} from '@/lib/utils/rules/systems/catalog';
import { validateComposition } from '@/lib/utils/rules/systems/composition/compose';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

const builtin = (module: string, rest: Partial<SystemMeta> = {}): SystemMeta => ({
    module,
    kind: 'addon',
    keys: [],
    requires: ['core'],
    builtin: true,
    toggle: 'free',
    i18n: {},
    ...rest,
});

const metas: SystemMeta[] = [
    { module: 'core', kind: 'base', keys: ['plain'], i18n: {} },
    { module: 'other', kind: 'base', keys: ['alt'], i18n: {} },
    builtin('rest', { contentKinds: ['careers'] }),
    builtin('fear', { toggle: 'setup' }),
    builtin('magic', { toggle: 'fixed' }),
    builtin('lore', { requires: ['core', 'magic'] }),
    { module: 'extra', kind: 'addon', keys: [], requires: ['core'], i18n: {} },
    {
        module: 'combo',
        kind: 'preset',
        keys: ['combo'],
        preset: { base: 'core', modules: ['-rest', 'extra'] },
        i18n: {},
    },
];

const ALL = ['fear', 'lore', 'magic', 'rest'];

const plain = (modules?: string[]): SystemSelection => ({
    key: 'plain',
    ...(modules && { modules }),
});

const modulesOf = (system: SystemSelection) =>
    composition(system, metas).modules;

describe('builtin modules in a composition', () => {
    it.each([
        ['no list', plain(), ALL],
        ['an empty list', plain([]), ALL],
        ['a negation', plain(['-rest']), ['fear', 'lore', 'magic']],
        ['a builtin named outright', plain(['rest']), ALL],
        ['an id beats its own negation', plain(['-rest', 'rest']), ALL],
        ['an optional module', plain(['extra']), ['extra', ...ALL]],
        [
            'an optional module and a negation',
            plain(['-fear', 'extra']),
            ['extra', 'lore', 'magic', 'rest'],
        ],
        [
            'a preset that negates',
            { key: 'combo' },
            ['extra', 'fear', 'lore', 'magic'],
        ],
        ['a base without builtins', { key: 'alt', modules: [] }, []],
    ])('%s', (_, system, expected) => {
        expect(modulesOf(system)).toEqual([...expected].sort());
        expect(validateComposition(system, metas)).toEqual([]);
    });

    it('content kinds follow the switch', () => {
        expect(contentKindsOf(plain([]), metas)).toContain('careers');
        expect(contentKindsOf(plain(['-rest']), metas)).not.toContain(
            'careers'
        );
    });

    it('only a builtin of the same base may be negated', () => {
        const unknown = (key: string, modules: string[]) =>
            unknownIds({ key, modules }, metas).map((i) => i.module);

        expect(unknown('plain', ['-rest', '-extra', '-nope', '-core'])).toEqual(
            ['-extra', '-nope', '-core']
        );
        expect(unknown('alt', ['-rest'])).toEqual(['-rest']);
    });

    it('a negation that breaks requires is an issue', () =>
        expect(validateComposition(plain(['-magic']), metas)).toEqual([
            { code: 'missingRequires', module: 'lore', detail: 'magic' },
        ]));
});

describe('storedModules', () => {
    it.each([
        [plain(), []],
        [plain(['-rest']), ['-rest']],
        [plain(['rest', 'extra', 'extra']), ['extra']],
        [plain(['-rest', 'rest']), []],
        [{ key: 'combo' }, ['-rest', 'extra']],
    ])('%j -> %j', (system, expected) => {
        const modules = storedModules(system, metas);

        expect(modules).toEqual(expected);
        expect(modulesOf({ key: system.key, modules })).toEqual(
            modulesOf(system)
        );
    });
});

describe('switching a builtin module', () => {
    it('writes a negation, and drops it on the way back', () => {
        const off = withModule(plain(['extra']), 'rest', false, metas);

        expect(off).toEqual(plain(['-rest', 'extra']));
        expect(withModule(off, 'rest', false, metas)).toEqual(off);
        expect(withModule(off, 'rest', true, metas)).toEqual(plain(['extra']));
    });

    it('an optional module keeps earlier negations and never gets one', () => {
        const on = withModule(plain(['-rest']), 'extra', true, metas);

        expect(on).toEqual(plain(['-rest', 'extra']));
        expect(withModule(on, 'extra', false, metas)).toEqual(plain(['-rest']));
    });

    it('switches off a builtin that the list names outright', () =>
        expect(withModule(plain(['rest']), 'rest', false, metas)).toEqual(
            plain(['-rest'])
        ));

    it('counts as a change with its setup flag', () => {
        expect(moduleChange(plain(), plain([]), metas).changed).toBe(false);
        expect(moduleChange(plain(), plain(ALL), metas).changed).toBe(false);
        expect(moduleChange(plain(), plain(['-fear']), metas)).toEqual({
            changed: true,
            added: [],
            removed: ['fear'],
            setup: ['fear'],
        });
    });

    it('a fixed module has no toggle but still explains the others', () => {
        const toggles = moduleToggles(plain(['-rest']), metas);

        expect(toggles.map((t) => [t.id, t.active])).toEqual([
            ['extra', false],
            ['fear', true],
            ['lore', true],
            ['rest', false],
        ]);
        expect(
            moduleToggles(plain(['-lore', '-magic']), metas).find(
                (t) => t.id === 'lore'
            )?.reason
        ).toEqual({ code: 'missingRequires', module: 'magic' });
    });
});

describe('what a request may send', () => {
    it('names the fixed modules that a list leaves out', () => {
        expect(missingFixed(plain(['-rest']), metas)).toEqual([]);
        expect(missingFixed(plain(['-lore', '-magic']), metas)).toEqual([
            { code: 'missingRequires', module: 'core', detail: 'magic' },
        ]);
    });

    it('lists optional modules by id and builtin ones as negations', () =>
        expect(listableModules(metas)).toEqual([
            '-rest',
            '-fear',
            '-lore',
            'extra',
        ]));

    it.each([
        ['morale', true],
        ['-morale', true],
        ['--morale', false],
        ['-', false],
        ['mo-rale', false],
        ['Morale', false],
    ])('%s is a well-formed entry: %s', (id, ok) =>
        expect(MODULE_ID_RE.test(id)).toBe(ok)
    );
});
