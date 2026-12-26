import { describe, expect, it } from 'vitest';

import { composeSystem, compositionOrder } from '../compose';
import { previewComposition } from '../preview';

import { noActions } from '@/lib/utils/battle/actions/none';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    composition,
    contentKindsOf,
    dmSectionsOf,
    moduleMetaOf,
} from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { MODULES } from '@/lib/utils/rules/systems/registry';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

const composed = (system: SystemSelection): RuleSystemDefinition => {
    const { base, modules } = composition(system);

    return composeSystem(
        MODULES[base] as RuleSystemDefinition,
        compositionOrder(base, modules).map((id) => ({
            id,
            claims: moduleMetaOf(id)?.claims,
            build: MODULES[id] as never,
        }))
    );
};

describe('previewComposition', () => {
    it.each([
        ['homm', { key: 'homm' }],
        ['bare d20', { key: 'dnd5e', modules: [] }],
        ['wfrp', { key: 'wfrp' }],
    ])('equals composeSystem(base, modules) for %s', (_, system) => {
        const current: SystemSelection = {
            key: 'dnd5e',
            modules: ['heroscaling'],
        };

        const preview = previewComposition(current, system);

        const expected = composed(system);

        const sections = sectionsOfComposition(composition(system));

        expect(preview.sheetBlocks).toBe(expected.sheet?.blocks.length ?? 0);
        expect(preview.actions).toEqual(
            Object.keys((expected.combat.actions ?? noActions).catalog).sort()
        );
        expect(preview.contentKinds).toEqual(
            [...contentKindsOf(system)].sort()
        );
        expect(preview.dmSections).toEqual([...dmSectionsOf(system)].sort());
        expect(preview.rulesSections).toEqual(
            Object.keys(sections).filter((key) => sections[key].mechanic)
        );
        expect(ruleSystemOf({ system }).sheet?.blocks.length ?? 0).toBe(
            preview.sheetBlocks
        );
    });

    it('lists added and removed modules against the current selection', () => {
        const preview = previewComposition(
            { key: 'dnd5e', modules: ['heroscaling'] },
            { key: 'dnd5e', modules: ['lair'] }
        );

        expect(preview.added).toEqual(['lair']);
        expect(preview.removed).toEqual(['heroscaling']);
    });
});
