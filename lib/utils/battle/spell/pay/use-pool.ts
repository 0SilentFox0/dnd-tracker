import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { AbilityPool } from '@/types/battle';

/** The pool of the uses of one spell, also for the first spend in battle */
export function usePool(layers: MagicLayersRules, level: number): AbilityPool {
    const { uses, per } = layers.charges;

    return {
        label: '',
        max: uses[level - 1] ?? 0,
        ...(per === 'battle'
            ? { rest: null, volatile: true as const }
            : { rest: per }),
    };
}
