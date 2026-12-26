import type { AttackType } from '@/lib/constants/battle';
import type { RollModUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine, TextRef } from '@/types/text';

export interface AttackRiderOffer {
    options: { effect: string; dice: number; label: TextRef }[];
    maxEffects: number;
    sneakKey: string;
    sneakDice: number;
    /** The next selection after the player taps `effect`; unchanged when it does not fit */
    toggle(selected: string[], effect: string): string[];
}

export interface HitRidersCtx {
    attacker: BattleParticipant;
    round: number;
    effects: string[];
}

export interface HitRidersPlan {
    /** Set when the chosen riders cannot be bought */
    rejected?: TextRef;
    /** Damage dice forgone to pay for the riders */
    dice: number;
    /** Resolves the riders after the hit event fired; returns true when something was applied */
    apply(
        flow: ActionFlow,
        targetId: string,
        fired: readonly string[]
    ): boolean;
}

export interface MasteryStrikeCtx {
    flow: ActionFlow;
    attackerId: string;
    targetId: string;
    attack: BattleAttack;
    hit: boolean;
}

export interface MasteryHooks {
    /** Weapon-mastery effect of a resolved strike (hit or miss) */
    onStrike(ctx: MasteryStrikeCtx): void;
    /** After a melee hit: whether a second adjacent creature may be struck, and the attacker with that use spent */
    cleave(
        attacker: BattleParticipant,
        attack: BattleAttack,
        round: number
    ): { spent: BattleParticipant } | null;
}

export interface DamageDiceCtx {
    participants: BattleParticipant[];
    attackerId: string;
    targetId: string;
    attack: BattleAttack;
    rolls: number[];
    slots: number[];
    rng: Rng;
    round: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

export interface DamageDiceAdjust {
    rolls: number[];
    rerolled: boolean;
    uses: RollModUse[];
    lines: LogLine[];
}

export interface SpellAttackAdjustCtx {
    participants: BattleParticipant[];
    casterId: string;
    targetId: string;
    natural: number;
    total: number;
    ac: number;
    attackKind: AttackType;
    hit: boolean;
    locked: boolean;
    rng: Rng;
    round: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

export interface RuleSystemAttackHooks {
    masteries?: MasteryHooks;
    /** Optional riders bought at the hit (offer for the wizard); absent means none */
    riderOptions?(
        attacker: BattleParticipant,
        round: number
    ): AttackRiderOffer | null;
    /** Cost and resolution of the riders a request chose; absent means the request's riders are ignored */
    hitRiders?(ctx: HitRidersCtx): HitRidersPlan;
    /** Rerolls, floors or keeps the better of the weapon damage dice; absent means the dice stand */
    adjustDamageDice?(ctx: DamageDiceCtx): DamageDiceAdjust;
    /** Turns a spell attack roll into a hit (or a miss) after the roll; absent means the roll stands */
    adjustSpellAttack?(ctx: SpellAttackAdjustCtx): {
        hit: boolean;
        total: number;
        uses: RollModUse[];
        lines: LogLine[];
    };
}
