import { describe, expect, it } from 'vitest';

import { systemUiOf } from '@/components/systems/registry';
import { systemServerOf } from '@/lib/server/systems/registry';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    listableModules,
    missingFixed,
    moduleToggles,
} from '@/lib/utils/rules/systems/catalog';
import { validateComposition } from '@/lib/utils/rules/systems/composition/compose';

const ROUTES = ['race-profiles', 'race-profile'];

const OFF = ['-wfrpcreation'];

const layersOf = (modules?: string[]) => {
    const rules = { ...DEFAULT_RULES, system: { key: 'wfrp', modules } };

    const server = systemServerOf(rules);

    return {
        rules: ruleSystemOf(rules),
        ui: systemUiOf('wfrp', modules),
        drafts: server.drafts,
        routes: Object.keys(server.routes?.campaign ?? {}),
    };
};

describe('wfrpcreation module composition', () => {
    it.each([
        ['no list', undefined],
        ['an empty list', []],
    ])('is on for a campaign with %s', (_, modules) => {
        const on = layersOf(modules);

        expect(on.rules.creation).toBe(true);
        expect(on.ui.DraftForm).toBeDefined();
        expect(on.ui.RaceProfileEditor).toBeDefined();
        expect(on.drafts).toBeDefined();
        expect(on.routes).toEqual(expect.arrayContaining(ROUTES));
    });

    it('takes its form, editor, drafts and routes away without it', () => {
        const on = layersOf();

        const off = layersOf(OFF);

        expect(off.rules.creation).toBeUndefined();
        expect(off.ui.DraftForm).toBeUndefined();
        expect(off.ui.RaceProfileEditor).toBeUndefined();
        expect(off.drafts).toBeUndefined();
        expect(off.routes).toEqual(
            on.routes.filter((id) => !ROUTES.includes(id))
        );
    });

    it('is no switch: nobody is offered it, a stored negation is reported', () => {
        expect(moduleToggles({ key: 'wfrp' }).map((t) => t.id)).not.toContain(
            'wfrpcreation'
        );
        expect(listableModules()).not.toContain('-wfrpcreation');
        expect(missingFixed({ key: 'wfrp', modules: OFF })).toEqual([
            { code: 'missingRequires', module: 'wfrp', detail: 'wfrpcreation' },
        ]);
    });

    it('the other modules play without it, it does not play without careers', () => {
        expect(validateComposition({ key: 'wfrp', modules: OFF })).toEqual([]);
        expect(
            validateComposition({
                key: 'wfrp',
                modules: ['-wfrpcareers', '-wfrpdowntime', '-wfrpmagic'],
            })
        ).toEqual([
            expect.objectContaining({
                code: 'missingRequires',
                module: 'wfrpcreation',
                detail: 'wfrpcareers',
            }),
        ]);
    });
});
