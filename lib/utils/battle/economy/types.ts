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

export interface BudgetLeft {
    id: string;
    left: number;
    max: number;
}

export interface EconomyLose {
    /** Also drops the pool of extra actions and every budget besides the bonus one */
    all?: true;
    /**
     * The act has its own price, so a budget does not lose the whole stock: 'paid' was paid already,
     * a use takes its price. The system's own turn ignores it.
     */
    price?: ActionUse | 'paid';
}

export interface EconomyReset {
    rules: Ruleset;
    lost: readonly SpendKind[];
    extra: number;
    /** Writes `pendingExtraActions` even when 0 is already meant by the absent key */
    writePool?: boolean;
    /** Single actions of the main budget the turn loses as it starts, after `extra` and `lost` */
    take?: number;
}

export interface RuleSystemEconomy {
    blocker(
        p: BattleParticipant,
        cost: ActionCost,
        rules: Ruleset
    ): EconomyBlock | null;
    /** Whether an act of this cost could be started now */
    canBegin(p: BattleParticipant, cost: ActionCost): boolean;
    /** Action state only: ending effects is `spendOwnAction`'s job */
    spend(
        p: BattleParticipant,
        cost: ActionCost,
        rules: Ruleset
    ): BattleParticipant;
    lose(
        p: BattleParticipant,
        kinds: readonly SpendKind[],
        opts?: EconomyLose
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
    budgets(p: BattleParticipant): BudgetLeft[];
    untouched(p: BattleParticipant): boolean;
    /** "Already acted this turn" */
    acted(p: BattleParticipant): boolean;
    /** Units of the main budget the cost takes */
    mainPrice(cost: ActionCost): number;
    /** Of the `n` further strikes of an attack about to be bought, how many it gets */
    extraStrikes(p: BattleParticipant, n: number): number;
}
