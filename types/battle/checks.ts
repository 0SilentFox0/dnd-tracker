import type { AttackType } from '@/lib/constants/battle';
import type { ScaleVisibility } from '@/lib/utils/rules/scales/constants';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';

/** A check in a participant's queue; the numbers are already counted */
export interface PendingCheck {
    kind?: undefined;
    /** Set on a check a strike of an attack phase opened: what a strike back of its branch must respect */
    strike?: StrikeContext;
    id: string;
    /** Whose ability it is; the one who holds the entry rolls */
    ownerId: string;
    abilityKey: string;
    /** Kept only for an ability that may be gone by the time of the roll */
    fallback?: ResolvedAbility;
    effectIndex: number;
    /** The scale the check belongs to */
    scale?: string;
    /** The strictest visibility of the scales its numbers come from, fixed when it was opened */
    veil?: ScaleVisibility;
    /** Set on a player's copy: the numbers were cut */
    veiled?: true;
    event: AbilityEvent;
    round: number;
    depth: number;
    dice: string;
    bonus: number;
    atLeast: number;
}

export interface StrikeContext {
    /** The first strike of its series */
    first: boolean;
    /** Somebody answered already, or nobody may */
    blocked: boolean;
    /** Shared by the checks one strike opened, so only one of them answers it */
    id?: string;
}

/** A strike back waiting for its roll: the limit and the reaction are already spent */
export interface PendingStrike {
    kind: 'strike';
    id: string;
    ownerId: string;
    abilityKey: string;
    ability: Pick<ResolvedAbility, 'key' | 'name' | 'label' | 'limits' | 'rolls'>;
    /** Whom to strike */
    targetId: string;
    attackKind: AttackType;
    usesReaction: boolean;
    round: number;
    /** The use goes back when the strike cannot happen */
    refundable: boolean;
    /** The answer was counted against the reaction */
    counted?: true;
    /** Answers one reaction paid for when this one was counted */
    allowed?: number;
}

/** An entry of the queue a battle waits on */
export type PendingEntry = PendingCheck | PendingStrike;

/** The latest roll of a one-die check that gives or takes a turn, for the die and the result card */
export interface LastCheck {
    /** Unique per roll, unlike the id of the check */
    id: string;
    scale?: string;
    veil?: ScaleVisibility;
    sides: number;
    die: number;
    /** Absent when the number of the scale is hidden from the viewer, as `atLeast` */
    bonus?: number;
    atLeast?: number;
    outcome: 'extraTurn' | 'halt' | 'none';
}

/** A check of a scale that was answered; fires `checkResolved` at the end of the turn */
export interface SettledCheck {
    scale: string;
    result: 'success' | 'fail';
}

export interface CheckQueueState {
    /** Checks waiting for a person to roll them */
    pendingChecks?: PendingEntry[];
    /** Strike backs the reaction paid for since the owner's turn began */
    strikeBacks?: number;
}
