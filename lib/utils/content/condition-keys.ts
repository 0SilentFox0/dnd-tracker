import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';
import {
    isCustomConditionKey,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';

export interface EffectNode {
    kind: string;
    flag?: unknown;
    condition?: unknown;
    conditions?: unknown;
    options?: readonly EffectNode[];
}

export const flattenEffects = (effects: readonly EffectNode[]): EffectNode[] =>
    effects.flatMap((e) => [e, ...flattenEffects(nestedEffects(e) ?? [])]);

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
