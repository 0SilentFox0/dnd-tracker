import type { Ruleset } from '@/lib/utils/rules/schema';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type { PoolValues } from '@/types/characters/operations';
import type { CharacterResources } from '@/types/characters/state';

export type RestKind = 'short' | 'long';

export interface RestCtx {
    classes: readonly HeroClassEntry[];
    /** Pool values a rest leaves as they are */
    kept: PoolValues;
    rules: Ruleset;
}

export interface RuleSystemRest {
    /** Rests a party takes; absent means only a new session gives back */
    kinds?: readonly RestKind[];
    /** `resources.charges` already holds what the period gave back; present when `kinds` is */
    apply?(
        kind: RestKind,
        resources: CharacterResources,
        ctx: RestCtx
    ): CharacterResources;
    /** A spell that gives a short rest without opening it: what returns besides charges and healing */
    benefit?: {
        restore(resources: CharacterResources): CharacterResources;
        keepCastSpend(
            rested: CharacterResources,
            before: CharacterResources,
            cast: CharacterResources
        ): CharacterResources;
    };
    onSession?(
        resources: CharacterResources,
        characteristics: unknown
    ): CharacterResources;
}
