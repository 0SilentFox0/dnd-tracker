import type { StrikeRiderEffect } from '@/lib/utils/abilities/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { LogLine } from '@/types/text';

export type AttackMode = 'normal' | 'advantage' | 'disadvantage';

export type RollOutcome = 'hit' | 'crit' | 'miss' | 'critFail';

export interface ForcedMode {
    mode: AttackMode;
    reason: LogLine;
}

export interface Strike {
    targetId: string;
    forced?: ForcedMode;
    d20?: number;
    second?: number;
    outcome?: RollOutcome;
    damage: number[];
}

export interface AttackOutcomeSummary {
    kind: 'miss' | 'hit' | 'crit';
    targetId: string;
    damage: number;
    downed: boolean;
    splash?: boolean;
}

export interface AttackFlowState {
    step:
        | 'closed'
        | 'weapon'
        | 'target'
        | 'roll'
        | 'damage'
        | 'summary'
        | 'submitting'
        | 'result';
    weaponCount: number;
    attackId?: string;
    maxTargets: number;
    diceSlots: number[];
    targetIds: string[];
    mode: AttackMode;
    strikes: Strike[];
    index: number;
    error?: LogLine;
    results: AttackOutcomeSummary[];
    waitingCrit?: boolean;
    /** one-click attack driven by the quick card: the wizard dialog stays closed */
    quick?: boolean;
    picked?: boolean;
    offHand?: boolean;
    inspiration?: boolean;
    /** server-judged systems decide hit/miss on the server, so there is no damage step */
    judge?: 'server';
    cunningStrike?: StrikeRiderEffect[];
    /** the system's own input of the attack, sent as is */
    system?: SystemSlot;
}

export type AttackFlowAction =
    | {
          type: 'OPEN';
          weaponCount: number;
          attackId: string;
          maxTargets: number;
          diceSlots: number[];
          targetIds?: string[];
          picked?: boolean;
          offHand?: boolean;
      }
    | {
          type: 'SELECT_WEAPON';
          attackId: string;
          maxTargets: number;
          diceSlots: number[];
      }
    | { type: 'CHANGE_WEAPON' }
    | { type: 'TOGGLE_TARGET'; id: string }
    | { type: 'SET_TARGETS'; ids: string[] }
    | {
          type: 'CONFIRM_TARGETS';
          forced?: Record<string, ForcedMode | undefined>;
      }
    | { type: 'SET_MODE'; mode: AttackMode }
    | { type: 'SET_INSPIRATION'; value: boolean; forced?: ForcedMode }
    | { type: 'SET_SYSTEM_INPUT'; value: SystemSlot | null }
    | { type: 'SET_CUNNING_STRIKE'; effects: StrikeRiderEffect[] }
    | {
          type: 'ROLL';
          d20?: number;
          second?: number;
          outcome: RollOutcome;
          judge?: 'server';
          damage?: number[];
      }
    | {
          type: 'QUICK_ROLL';
          d20?: number;
          second?: number;
          outcome: RollOutcome;
          damage: number[];
          judge?: 'server';
      }
    | { type: 'DAMAGE'; values: number[] }
    | { type: 'BACK' }
    | { type: 'SUBMIT' }
    | { type: 'WAIT_CRIT' }
    | { type: 'SUCCESS'; results: AttackOutcomeSummary[] }
    | { type: 'FAIL'; error: LogLine }
    | { type: 'CLOSE' };
