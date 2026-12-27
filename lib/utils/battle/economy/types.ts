import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export type SpendKind = 'main' | 'minor' | 'reaction';

export type ActionUse =
    | 'attack'
    | 'secondAttack'
    | 'move'
    | 'spell'
    | 'ability'
    | 'item'
    | 'gear'
    | 'control'
    | `action:${string}`;

export interface ActionCost {
    kind: SpendKind;
    use?: ActionUse;
    amount?: number;
}

export interface EconomyBlock {
    code: 'spent' | 'short' | 'limit';
    need?: number;
    left?: number;
}

export interface ActionsLeft {
    kind: SpendKind;
    left: number;
    max: number;
}

export interface EconomyReset {
    rules: Ruleset;
    lost: readonly SpendKind[];
    extra: number;
    /** Writes `pendingExtraActions` even when 0 is already meant by the absent key */
    writePool?: boolean;
}

export interface RuleSystemEconomy {
    blocker(
        p: BattleParticipant,
        cost: ActionCost,
        rules: Ruleset
    ): EconomyBlock | null;
    /** Action state only: ending effects is `spendOwnAction`'s job */
    spend(
        p: BattleParticipant,
        cost: ActionCost,
        rules: Ruleset
    ): BattleParticipant;
    /** `all` also drops the pool of extra actions */
    lose(
        p: BattleParticipant,
        kinds: readonly SpendKind[],
        opts?: { all?: true }
    ): BattleParticipant;
    /** Drops the pool of extra actions; the same object when there is none */
    expire(p: BattleParticipant): BattleParticipant;
    restore(
        p: BattleParticipant,
        kinds: readonly SpendKind[]
    ): BattleParticipant;
    grant(p: BattleParticipant, n: number): BattleParticipant;
    reset(p: BattleParticipant, ctx: EconomyReset): BattleParticipant;
    left(p: BattleParticipant, rules: Ruleset): ActionsLeft[];
    untouched(p: BattleParticipant): boolean;
}
