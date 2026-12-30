import type { RollModUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import type { RollMode } from '@/lib/utils/battle/attack/bonus-math';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type {
    DamageConsequencesInput,
    DamageConsequencesResult,
} from '@/lib/utils/battle/damage/consequences';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { CriticalEffect } from '@/types/battle/crits';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine, TextRef } from '@/types/text';

export interface RuleSystemHitModel {
    offense(p: BattleParticipant): number;
    defense(p: BattleParticipant): number;
    winChance(off: number, def: number): number;
    damage(p: BattleParticipant): number;
    /** Multiplier on effective HP for protection that offense/defense do not capture (armour, ward) */
    durability?(p: BattleParticipant): number;
    /** Save modifiers the balance of a party member reports; absent means none */
    saves?(p: BattleParticipant): Partial<Record<string, number>>;
    /** Hit chance of an average matchup; party/unit factors are relative to it */
    refHit: number;
    /** Reference for library units when it differs from the hero one */
    refHitUnit?: number;
}

export interface ResolveAttackCtx {
    attacker: BattleParticipant;
    target: BattleParticipant;
    attack: BattleAttack;
    participants: BattleParticipant[];
    rules: Ruleset;
    rng: Rng;
    manualRoll?: number;
    /** Scene-level state of the system, as the previous attack left it */
    sceneState?: SystemSlot;
    /** The system's own input of the request, parsed by `SystemServer.schemas.attackInput` */
    system?: SystemSlot;
    /** Player-side dice and options of an attack made on the actor's turn */
    roll?: {
        advantage?: number;
        disadvantage?: number;
        mode?: RollMode;
        inspiration?: boolean;
    };
    /** Modifiers of the action events fired before the attack, by participant id */
    modifiers?: Record<string, StaticEffect[]>;
    map?: BattleMapConfig | null;
    crit?: CritPicker;
    /** Current round; limited roll modifiers are skipped without it */
    round?: number;
    /** Server-rolled strike outside the actor's turn (retaliation, opportunity, readied, legendary) */
    offTurn?: { noun: TextRef };
}

export interface ResolvedAttack {
    isHit: boolean;
    /** With isHit false: the attack succeeded, the system only gave up its damage (a grapple) */
    landed?: true;
    /** margin, location and system carry the test details */
    attackRoll: AttackRollResult;
    /** Written to actionDetails.targetAC (0 when there is no defence value) */
    defenseValue?: number;
    lines: LogLine[];
    /** Next scene state; absent = unchanged */
    scene?: SystemSlot;
    /** Applied by the pipeline to the up-to-date attacker (a spent resource) */
    attackerUpdate?: (p: BattleParticipant) => BattleParticipant;
    /** Applied to the up-to-date target before damage (a state the exchange itself changes) */
    targetUpdate?: (p: BattleParticipant) => BattleParticipant;
    /** Applied to a third participant the exchange wounds: the guardian who suffers a riposte for the attacker */
    guardianUpdate?: {
        id: string;
        apply: (p: BattleParticipant) => BattleParticipant;
    };
    /** Limited roll modifiers spent by this judgement */
    uses?: RollModUse[];
}

export interface MitigateStep {
    key: string;
    value: number;
    label: LogLine;
    side: 'attacker' | 'target';
}

export interface MitigateCtx {
    attacker: BattleParticipant;
    target: BattleParticipant;
    /** Rolled weapon damage (dice + flat bonus), before the system's own modifiers */
    weapon: number;
    /** 0 means the target is immune (d20 damage was resisted to nothing); otherwise positive, weapon damage is in `weapon` */
    amount: number;
    margin: number;
    location: string;
    /** The attack roll was a critical (a system may double damage on a hit) */
    crit: boolean;
    attackRoll?: number;
    attack: BattleAttack;
    rng: Rng;
    rules: Ruleset;
    /** A free strike outside the actor's turn */
    offTurn?: boolean;
    map?: BattleMapConfig | null;
    participants?: BattleParticipant[];
}

export interface MitigateResult {
    amount: number;
    redirectTo?: string;
    steps: MitigateStep[];
    totalLabel: LogLine;
    /** Follow-up applied to the target after the hit (e.g. a critical wound) */
    afterHit?(
        target: BattleParticipant,
        round: number
    ): { participant: BattleParticipant; message: LogLine };
    attackerUpdate?(attacker: BattleParticipant): BattleParticipant;
}

export type DamageSource =
    | 'ability'
    | 'zone'
    | 'dot'
    | 'hazard'
    | 'pending'
    | 'rider'
    | 'thorns'
    | 'extra';

export interface MitigateDamageInput {
    target: BattleParticipant;
    /** Positive: what the resistances left */
    amount: number;
    damageType?: string;
    source: DamageSource;
    attacker?: BattleParticipant;
    rules: Ruleset;
    rng: Rng;
}

export interface DamageCtx {
    rules: Ruleset;
    crit: boolean;
    hit?: Omit<MitigateCtx, 'rules' | 'crit'>;
}

export interface DamageResult {
    /** The critical rolls the damage dice twice; absent means it does not */
    doubleDice?: boolean;
    mitigated?: MitigateResult;
}

export type ZeroHpCtx = DamageConsequencesInput & {
    rules: Ruleset;
    manual?: boolean;
};

/** Runs after `onZeroHp`, folding over its result: what else a blow does to the target (breaks concentration, drops a bank) */
export type DamagedHook = (
    ctx: ZeroHpCtx,
    result: DamageConsequencesResult
) => DamageConsequencesResult;

export interface AfterAttackCtx {
    participants: BattleParticipant[];
    attackerId: string;
    defenderId: string;
    defenderBefore?: BattleParticipant;
    criticalEffect?: CriticalEffect;
    /** First strike of the volley */
    first: boolean;
    round: number;
    rules: Ruleset;
    sceneState?: SystemSlot;
    /** The attack missed critically (natural 1) */
    critFail?: boolean;
    handled?: true;
    /** The target's free strike back at the attacker (core primitive: no limits, no accounting); `provoked` ignores the reaction rules */
    counterStrike(
        provoked: boolean,
        from?: { participants: BattleParticipant[]; sceneState?: SystemSlot }
    ): AfterAttackResult | null;
}

export interface AfterAttackResult {
    participants: BattleParticipant[];
    actions: BattleAction[];
    sceneState?: SystemSlot;
    /** The strike has answered itself: core skips its own retaliation */
    handled?: true;
    /** Lines and HP changes that belong to the log entry of the strike being answered */
    messages?: LogLine[];
    hpChanges?: BattleAction['hpChanges'];
}

/** Runs after a strike resolved (`runAfterAttack`); null = nothing to add */
export type AfterAttackHook = (ctx: AfterAttackCtx) => AfterAttackResult | null;
