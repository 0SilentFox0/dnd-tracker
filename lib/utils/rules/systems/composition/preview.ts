import { noActions } from '@/lib/utils/battle/actions/none';
import { sectionsOfComposition } from '@/lib/utils/rules/section-registry';
import {
    composition,
    contentKindsOf,
    dmSectionsOf,
    moduleChange,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export interface CompositionPreview {
    sheetBlocks: number;
    rulesSections: string[];
    contentKinds: string[];
    dmSections: string[];
    actions: string[];
    added: string[];
    removed: string[];
    setup: string[];
}

export function previewComposition(
    current: SystemSelection,
    draft: SystemSelection
): CompositionPreview {
    const { base, modules } = composition(draft);

    const definition = ruleSystemOf({ system: draft });

    const sections = sectionsOfComposition({ base, modules });

    const { added, removed, setup } = moduleChange(current, draft);

    return {
        sheetBlocks: definition.sheet?.blocks.length ?? 0,
        rulesSections: Object.keys(sections).filter(
            (key) => sections[key].mechanic
        ),
        contentKinds: [...contentKindsOf(draft)].sort(),
        dmSections: [...dmSectionsOf(draft)].sort(),
        actions: Object.keys((definition.combat.actions ?? noActions).catalog).sort(),
        added,
        removed,
        setup,
    };
}
