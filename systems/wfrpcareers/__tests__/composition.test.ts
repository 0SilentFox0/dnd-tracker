import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { systemServerOf } from '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { sectionsOfSystem } from '@/lib/utils/rules/section-registry';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    contentKindsOf,
    listableModules,
    missingFixed,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { validateComposition } from '@/lib/utils/rules/systems/compose';
import { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
import {
    DEFAULT_CHARACTERISTICS,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';

const ROUTES = [
    'advance',
    'career',
    'career.advance',
    'career.revert',
    'career.trapping',
];

const OPERATIONS = [
    'advance',
    'advance.undo',
    'career.set',
    'career.advance',
    'career.revert',
    'career.trapping',
];

/** The dependants go too: a stored list without them is the only valid one */
const OFF = ['-wfrpcareers', '-wfrpcreation', '-wfrpdowntime', '-wfrpmagic'];

const layersOf = (modules?: string[]) => {
    const system = { key: 'wfrp', modules };

    const rules = { ...DEFAULT_RULES, system };

    const server = systemServerOf(rules);

    return {
        rules: ruleSystemOf(rules),
        ui: systemUiOf('wfrp', modules),
        sections: Object.keys(sectionsOfSystem(system)),
        kinds: [...contentKindsOf(system)],
        routes: Object.keys(server.routes?.character ?? {}),
        operations: Object.keys(server.operations ?? {}),
        heroRoles: server.heroRoles ?? [],
        aiParts: server.ext?.wfrp?.aiHeroParts ?? [],
    };
};

describe('wfrpcareers module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const on = layersOf(modules);

        expect(on.rules.identity?.role).toBeDefined();
        expect(on.ui.AdvancementTab).toBeDefined();
        expect(on.ui.AdvancementEditor).toBeDefined();
        expect(on.ui.dmPages?.careers).toBeDefined();
        expect(on.ui.rulesSections?.advancement).toBeDefined();
        expect(on.sections).toContain('advancement');
        expect(on.kinds).toContain('careers');
        expect(on.routes).toEqual(expect.arrayContaining(ROUTES));
        expect(on.operations).toEqual(expect.arrayContaining(OPERATIONS));
        expect(on.heroRoles).toHaveLength(1);
        expect(on.aiParts).toHaveLength(1);
    });

    it('takes its screens, section, kind, routes and operations away without it', () => {
        const on = layersOf(['-wfrpcreation', '-wfrpdowntime', '-wfrpmagic']);

        const off = layersOf(OFF);

        const without = (list: string[], gone: string[]) =>
            list.filter((id) => !gone.includes(id));

        expect(off.rules.identity).toEqual({ alignments: false });
        expect(off.ui.AdvancementTab).toBeUndefined();
        expect(off.ui.AdvancementEditor).toBeUndefined();
        expect(off.ui.dmPages?.careers).toBeUndefined();
        expect(off.ui.rulesSections?.advancement).toBeUndefined();
        expect(off.sections).toEqual(without(on.sections, ['advancement']));
        expect(off.kinds).toEqual(without(on.kinds, ['careers']));
        expect(off.routes).toEqual(without(on.routes, ROUTES));
        expect(off.operations).toEqual(without(on.operations, OPERATIONS));
        expect(off.heroRoles).toEqual([]);
        expect(off.aiParts).toEqual([]);
    });

    it('is no switch: nobody is offered it, a stored negation is reported', () => {
        expect(moduleToggles({ key: 'wfrp' }).map((t) => t.id)).not.toContain(
            'wfrpcareers'
        );
        expect(listableModules()).not.toContain('-wfrpcareers');
        expect(missingFixed({ key: 'wfrp' })).toEqual([]);
        expect(missingFixed({ key: 'wfrp', modules: OFF })).toEqual([
            { code: 'missingRequires', module: 'wfrp', detail: 'wfrpcareers' },
            { code: 'missingRequires', module: 'wfrp', detail: 'wfrpcreation' },
            { code: 'missingRequires', module: 'wfrp', detail: 'wfrpmagic' },
        ]);
    });

    it('creation, downtime and magic do not play without it', () => {
        for (const id of ['-wfrpcreation', '-wfrpdowntime', '-wfrpmagic'])
            expect(
                validateComposition({
                    key: 'wfrp',
                    modules: ['-wfrpcareers', id],
                })
            ).not.toEqual([]);

        expect(validateComposition({ key: 'wfrp', modules: OFF })).toEqual([]);
    });

    it('its sheet state is read and kept whatever the campaign plays with', () => {
        const career = { careerId: 'c', tier: 2, ticks: ['ws'] };

        const stored = { ...DEFAULT_CHARACTERISTICS, career };

        const read = readCharacteristics({ characteristics: stored });

        expect(read.career).toEqual(career);
        expect(keepForeign(stored, read).career).toEqual(career);
    });
});
