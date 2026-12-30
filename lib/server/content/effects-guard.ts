import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import { assertEffectLimits } from '@/lib/server/content/system-limits';
import {
    effectKey,
    type EffectOwnership,
    isEffectInComposition,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import {
    conditionKeysOf,
    type EffectNode,
    flattenEffects,
    isForeignCondition,
} from '@/lib/utils/content/condition-keys';
import {
    composition,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export type EffectOwner = { effects: readonly EffectNode[]; limits?: object };

export function assertEffectsInComposition(
    system: SystemSelection,
    abilities: readonly EffectOwner[] | undefined,
    existing: readonly EffectOwner[] = [],
    own: EffectOwnership = SYSTEM_EFFECT_OWNERSHIP
): void {
    if (!abilities?.length) return;

    assertEffectLimits(system, abilities, existing);

    const c = composition(system);

    const kept = new Set(
        existing.flatMap((a) => flattenEffects(a.effects).map(effectKey))
    );

    if (
        abilities.some((a) =>
            flattenEffects(a.effects).some(
                (e) =>
                    !isEffectInComposition(e, c, own) && !kept.has(effectKey(e))
            )
        )
    )
        throw new ContentError(API_ERRORS.EFFECT_OUTSIDE_COMPOSITION, 422);

    const standard = ruleSystemOf({ system }).conditionSet.keys;

    const keptConditions = new Set(
        existing.flatMap((a) => flattenEffects(a.effects).flatMap(conditionKeysOf))
    );

    if (
        abilities.some((a) =>
            flattenEffects(a.effects).some((e) =>
                conditionKeysOf(e).some(
                    (key) =>
                        isForeignCondition(key, standard) &&
                        !keptConditions.has(key)
                )
            )
        )
    )
        throw new ContentError(API_ERRORS.CONDITION_UNKNOWN, 422);
}
