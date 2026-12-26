import type {
    AbilityRunContext,
    AbilityRunResult,
} from '@/lib/utils/abilities/engine/core/types';
import type { BattleParticipant } from '@/types/battle';

/** Stub: closes the entry and runs the branch the rolls choose */
export function resolveCheck(
    ps: BattleParticipant[],
    _rollerId: string,
    _checkId: string,
    _rolls: readonly number[],
    _ctx: AbilityRunContext,
    _opts: { auto: boolean }
): AbilityRunResult {
    return {
        participants: ps,
        messages: [],
        actionModifiers: {},
        fired: [],
        summons: [],
    };
}
