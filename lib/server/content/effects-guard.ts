import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import {
    effectKey,
    type EffectOwnership,
    isEffectInComposition,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import {
    isCustomConditionKey,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
import {
    composition,
    type SystemSelection,
} from '@/lib/utils/rules/systems/catalog';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export interface EffectNode {
    kind: string;
    flag?: unknown;
    condition?: unknown;
    conditions?: unknown;
    options?: readonly EffectNode[];
}

export type EffectOwner = { effects: readonly EffectNode[]; limits?: object };

export const flatten = (effects: readonly EffectNode[]): EffectNode[] =>
    effects.flatMap((e) => [e, ...flatten(nestedEffects(e) ?? [])]);

export const IMMUNITY_TRAIT_KEYS = ['fear', 'berserk', 'charm'];

export const conditionKeysOf = (e: EffectNode): string[] => {
    if (e.kind === 'applyCondition')
        return typeof e.condition === 'string' ? [e.condition] : [];

    return e.kind === 'flag' &&
        e.flag === 'conditionImmunity' &&
        Array.isArray(e.conditions)
        ? e.conditions.filter(
              (c): c is string =>
                  typeof c === 'string' && !IMMUNITY_TRAIT_KEYS.includes(c)
          )
        : [];
};

export const isForeignCondition = (key: string, standard: readonly string[]) =>
    !isCustomConditionKey(key) &&
    !isMechanicalConditionKey(key) &&
    !standard.includes(key);

export function assertEffectsInComposition(
    system: SystemSelection,
    abilities: readonly EffectOwner[] | undefined,
    existing: readonly EffectOwner[] = [],
    own: EffectOwnership = SYSTEM_EFFECT_OWNERSHIP
): void {
    if (!abilities?.length) return;

    const c = composition(system);

    const kept = new Set(
        existing.flatMap((a) => flatten(a.effects).map(effectKey))
    );

    if (
        abilities.some((a) =>
            flatten(a.effects).some(
                (e) =>
                    !isEffectInComposition(e, c, own) && !kept.has(effectKey(e))
            )
        )
    )
        throw new ContentError(API_ERRORS.EFFECT_OUTSIDE_COMPOSITION, 422);

    const standard = ruleSystemOf({ system }).conditionSet.keys;

    const keptConditions = new Set(
        existing.flatMap((a) => flatten(a.effects).flatMap(conditionKeysOf))
    );

    if (
        abilities.some((a) =>
            flatten(a.effects).some((e) =>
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
