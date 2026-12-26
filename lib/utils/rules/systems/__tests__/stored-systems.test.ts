import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import stored from './fixtures/stored-systems.json';

import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, RulesetSchema } from '@/lib/utils/rules/schema';
import {
    composition,
    moduleChange,
    unknownIds,
} from '@/lib/utils/rules/systems/catalog';
import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

/** Stored forms whose campaign had the morale module on; an unreadable list leaves the preset in force */
const HAD_MORALE = [
    'homm without a list',
    'homm full list as the wizard wrote it',
    'homm full list without the retired module',
    'homm from before the d20 split',
    'homm unsorted with repeats',
    'homm with the retired module negated',
    'homm with a free module negated',
    'homm with a retired and an unknown module',
];

const attempt = (run: () => unknown): unknown => {
    try {
        return run();
    } catch (e) {
        return { throws: (e as Error).message };
    }
};

describe('every stored form of rules.system', () => {
    it.each(stored)('$name', ({ system, expected }) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { selection: _selection, ...pinned } = expected;

        expect({
            composition: attempt(() => composition(system)),
            unknownIds: unknownIds(system),
            parseRules: attempt(() => parseRules({ system }).system),
            initialRules: attempt(() => initialRules(system).system),
            moduleChange: attempt(() =>
                moduleChange(system, { key: system.key })
            ),
        }).toEqual(pinned);
    });
});

it.each(stored.filter((s) => s.name !== 'unknown key'))(
    '$name: the courage scale and its mechanics follow the module',
    ({ name, system }) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const rules = parseRules({ system });

        const had = HAD_MORALE.includes(name);

        expect(rules.scales.list.map((s) => [s.ready, s.enabled])).toEqual(
            had ? [['courage', true]] : []
        );
        expect(
            rules.customMechanics.list.flatMap((m) =>
                m.ready === 'courage' || m.ready === 'panic' ? [m.ready] : []
            )
        ).toEqual(had ? ['courage', 'panic'] : []);
    }
);

it('an imported or published list with a retired id passes the strict schema', () => {
    const issuesOf = (modules: string[]) =>
        RulesetSchema.safeParse({ system: { key: 'homm', modules } }).error
            ?.issues;

    expect(issuesOf(['morale', 'unitstacks'])).toBeUndefined();
    expect(issuesOf(['morale', 'nope'])).toHaveLength(1);
});

describe('stored forms once a module is cut out of the wfrp base', () => {
    const metas = SYSTEM_META as unknown as SystemMeta[];

    const cut: SystemMeta = {
        module: 'wfrptest',
        kind: 'addon',
        keys: [],
        requires: ['wfrp'],
        builtin: true,
        i18n: {},
    };

    const builtin = composition({ key: 'wfrp' }).modules;

    beforeAll(() => void metas.push(cut));

    afterAll(() => void metas.splice(metas.indexOf(cut), 1));

    it.each([
        ['no list', undefined, true, undefined, []],
        ['an empty list', [], true, [], []],
        ['a negation', ['-wfrptest'], false, ['-wfrptest'], ['-wfrptest']],
        ['a full list', ['wfrptest'], true, ['wfrptest'], []],
    ])('%s', (_, modules, isOn, parsed, written) => {
        const system = { key: 'wfrp', ...(modules && { modules }) };

        const rules = parseRules({ system });

        expect(rules.system.modules).toEqual(parsed);
        expect(composition(rules.system).modules).toEqual(
            isOn ? [...builtin, 'wfrptest'].sort() : builtin
        );
        expect(initialRules(system).system).toEqual({
            key: 'wfrp',
            modules: written,
        });
    });
});
