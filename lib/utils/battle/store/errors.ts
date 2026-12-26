import { API_ERRORS, type ErrorParams } from '@/lib/constants/api-errors';
import type { TextRef } from '@/types/text';

export class BattleConflictError extends Error {
    constructor(readonly currentVersion?: number) {
        super(API_ERRORS.BATTLE_STATE_CHANGED);
        this.name = 'BattleConflictError';
    }
}

export class BattleAccessError extends Error {
    constructor(
        readonly status: 401 | 403 | 404,
        message: string
    ) {
        super(message);
        this.name = 'BattleAccessError';
    }
}

export type BattleRuleCode =
    | 'not_your_turn'
    | 'wrong_status'
    | 'participant_dead'
    | 'invalid_dice'
    | 'action_used'
    | 'invalid_target'
    | 'action_rejected'
    | 'ability_limit'
    | 'awaiting_dm'
    | 'crit_pending'
    | 'check_pending';

export class BattleRuleError extends Error {
    constructor(
        readonly code: BattleRuleCode,
        message: string,
        readonly params?: ErrorParams
    ) {
        super(message);
        this.name = 'BattleRuleError';
    }
}

/** A reason that may be a plain legacy string or a ref (its params must be flat: they travel as error params). */
export function ruleErrorOf(
    code: BattleRuleCode,
    reason: string | { message: string; params?: Record<string, unknown> }
): BattleRuleError {
    return typeof reason === 'string'
        ? new BattleRuleError(code, reason)
        : new BattleRuleError(
              code,
              reason.message,
              reason.params as ErrorParams | undefined
          );
}

export function rejectAction(
    message: string | TextRef,
    params?: ErrorParams
): never {
    throw typeof message === 'string'
        ? new BattleRuleError('action_rejected', message, params)
        : ruleErrorOf('action_rejected', message);
}

export class BattleMapVersionMissingError extends Error {
    constructor(mapId: string, version: number) {
        super(`battle map ${mapId}@${version} is gone`);
        this.name = 'BattleMapVersionMissingError';
    }
}
