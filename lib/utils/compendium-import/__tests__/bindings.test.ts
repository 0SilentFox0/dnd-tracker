import { describe, expect, it } from 'vitest';

import {
    bindingChoices,
    type CompendiumRef,
    withBinding,
    withOverwrite,
} from '../bindings';

import type { Translator } from '@/lib/i18n/translate/translator';
import type { CompendiumTargets } from '@/types/content/compendium-import';

const t = ((key: string, values?: { name: string }) =>
    `${key}:${values?.name}`) as unknown as Translator;

const ref: CompendiumRef = {
    key: 'r1',
    kind: 'spell',
    name: 'Fog Cloud',
    source: 'SRD',
    edition: 'one',
    unresolved: true,
};

const targets: CompendiumTargets = {
    local: [
        { kind: 'feats', id: 'f1', name: 'Alert' },
        { kind: 'spells', id: 's1', name: 'Fog' },
    ],
    templates: [
        {
            id: 'tpl',
            name: 'SRD',
            edition: 'one',
            rows: [{ kind: 'spells', id: 's2', name: 'Mist' }],
        },
    ],
};

describe('compendium bindings', () => {
    it('offers campaign records and template records of the referenced kind', () => {
        expect(bindingChoices(t, ref, targets)).toEqual([
            { value: 'local:0:1', label: 'dependencies.campaignOption:Fog' },
            { value: 'template:0:0', label: 'SRD: Mist (one)' },
        ]);
    });

    it('a new choice replaces the previous one, whichever side it came from', () => {
        const local = withBinding({}, ref, 'local:0:1', targets);

        expect(local).toEqual({
            bindings: { r1: { kind: 'spells', id: 's1' } },
            dependencies: [],
        });

        const template = withBinding(local, ref, 'template:0:0', targets);

        expect(template).toEqual({
            bindings: {},
            dependencies: [
                {
                    refKey: 'r1',
                    templateId: 'tpl',
                    kind: 'spells',
                    localId: 's2',
                    edition: 'one',
                },
            ],
        });
        expect(withBinding(template, ref, 'local:0:1', targets)).toEqual(local);
    });

    it('overwrite adds and removes a single key', () => {
        const on = withOverwrite({ overwriteKeys: ['a'] }, 'b', true);

        expect(on.overwriteKeys).toEqual(['a', 'b']);
        expect(withOverwrite(on, 'a', false).overwriteKeys).toEqual(['b']);
    });
});
