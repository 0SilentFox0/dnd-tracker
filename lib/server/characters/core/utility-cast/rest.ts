import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import {
    applyRestBenefit,
    restBenefitHeal,
} from '@/lib/utils/characters/resources/rest-benefit';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';
import type { CharacterResources } from '@/types/characters/state';

export interface RestBenefitPlanInput {
    sheet: SheetEffectSpellEffect;
    spellId: string;
    steps: number;
    targets: { id: string; maxHp: number; sheetEffects: SheetEffectEntry[] }[];
    rules: Pick<Ruleset, 'system'>;
}

/** Rolls each target's healing once; a target still carrying this spell's sheet entry (until the Long Rest) refuses the whole cast */
export function planRestBenefit({
    sheet,
    spellId,
    steps,
    targets,
    rules,
}: RestBenefitPlanInput) {
    if (targets.some((t) => t.sheetEffects.some((e) => e.spellId === spellId)))
        throw new ContentError(API_ERRORS.OOC_CAST_ALREADY_AFFECTED, 409);

    const byId = new Map(
        targets.map((t) => [
            t.id,
            { maxHp: t.maxHp, heal: restBenefitHeal(sheet, steps) },
        ])
    );

    const { benefit } = ruleSystemOf(rules).rest;

    return {
        ids: [...byId.keys()],
        apply: (id: string, resources: CharacterResources) => {
            const t = byId.get(id);

            return t
                ? applyRestBenefit(resources, t.heal, t.maxHp, benefit)
                : resources;
        },
    };
}
