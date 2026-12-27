import type {
    CoreActionAvailability,
    CoreActionDef,
    MovementInput,
    MovementResult,
    RunCoreActionInput,
    RunCoreActionResult,
} from '@/lib/utils/battle/actions/types';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** Core actions (dash, grapple, …) and movement; a system without them answers with `noActions` */
export interface RuleSystemActions {
    /** The rules' `actions` section is switched on */
    enabled(rules: Ruleset): boolean;
    catalog: Readonly<Record<string, CoreActionDef>>;
    cost(
        key: string,
        actor: BattleParticipant,
        participants: BattleParticipant[]
    ): CoreActionDef['cost'];
    /** What the act really pays; null when it pays no action */
    price(
        key: string,
        actor: BattleParticipant,
        participants: BattleParticipant[]
    ): ActionCost | null;
    targets(
        key: string,
        actor: BattleParticipant,
        participants: BattleParticipant[],
        map: BattleMapConfig | null | undefined
    ): BattleParticipant[];
    available(
        key: string,
        actor: BattleParticipant,
        participants: BattleParticipant[],
        map: BattleMapConfig | null | undefined,
        rules: Ruleset
    ): CoreActionAvailability;
    /** Standing up from prone is possible with the movement left */
    canStandUp(p: BattleParticipant, rules: Ruleset): boolean;
    run(input: RunCoreActionInput): RunCoreActionResult;
    /** A move with whatever it provokes (opportunities, dragging a grappled foe) */
    move(input: MovementInput): MovementResult;
    /** The weapon and reach a free strike uses; without it nobody leaves a reach. The base's `move` must call `resolveLeaveReach` */
    meleeStrike?(
        p: BattleParticipant
    ): { attack: BattleAttack; reachCells: number } | null;
    /** Drops holds whose grappler fell or is no longer adjacent; same array when there are none */
    releaseInvalidGrapples(
        ps: BattleParticipant[],
        map?: BattleMapConfig | null
    ): { participants: BattleParticipant[]; messages: LogLine[] };
}

export interface RuleSystemReactions {
    /** Why the participant cannot react now; null when it can */
    blocker(p: BattleParticipant, rules: Ruleset): LogLine | null;
}

/** Actions a creature takes outside its own turn, paid from a pool of their own; a system without them answers with `noOffTurnActions` */
export interface OffTurnActionRules {
    abilities(p: BattleParticipant): ResolvedAbility[];
    /** Why the action cannot be used now; null when it can. No `ability` means a plain attack */
    blocker(
        p: BattleParticipant,
        current: BattleParticipant | undefined,
        ability?: ResolvedAbility
    ): LogLine | null;
    spend(p: BattleParticipant, ability?: ResolvedAbility): BattleParticipant;
    /** What is left of the pool, for the participant's row */
    badge(p: BattleParticipant): LogLine | null;
}

export interface InitiativeScore {
    total: number;
    roll: number | null;
    die: number | null;
}
