import type { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { applyPreset } from '@/lib/utils/rules/presets/apply';
import {
    offeredPresets,
    type PresetText,
} from '@/lib/utils/rules/presets/catalog';
import type { RulePresetId } from '@/lib/utils/rules/presets/ids';
import { parseRules } from '@/lib/utils/rules/schema';

export interface RulesPresetChoice {
    id: RulePresetId;
    text: PresetText;
}

/** Writes the preset's sections over the raw rules, so the stored module list stays as it was */
export function withRulesPreset(
    raw: Prisma.InputJsonObject,
    { id, text }: RulesPresetChoice
): Prisma.InputJsonObject {
    const rules = parseRules(raw);

    const offered = offeredPresets(rules).some((p) => p.id === id);

    const result = offered ? applyPreset(rules, id, text) : undefined;

    if (!result?.ok)
        throw new ContentError(API_ERRORS.RULES_PRESET_UNAVAILABLE, 400);

    const { actionBudgets, magicLayers, scales, customMechanics } =
        result.rules;

    return {
        ...raw,
        ...({
            actionBudgets,
            magicLayers,
            scales,
            customMechanics,
        } as Prisma.InputJsonObject),
    };
}
