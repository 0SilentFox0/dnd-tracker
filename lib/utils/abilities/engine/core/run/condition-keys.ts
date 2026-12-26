import { nestedEffects } from '@/lib/utils/abilities/schema/effects/nested-effects';

type Node = { kind: string; condition?: unknown; options?: unknown };

/** Conditions an effect list can apply, looking inside when/randomOf/chooseOne branches */
export function conditionKeysOf(effects: readonly Node[]): string[] {
    return effects.flatMap((e) => {
        if (e.kind === 'applyCondition' && typeof e.condition === 'string')
            return [e.condition];

        const inner =
            nestedEffects(e) ??
            (e.kind === 'chooseOne' && Array.isArray(e.options)
                ? (e.options as Node[])
                : null);

        return inner ? conditionKeysOf(inner) : [];
    });
}
