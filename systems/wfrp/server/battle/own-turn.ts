import { editionOf } from '../../rules/edition';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import { logFields } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { battleActionToEvent, BattleRuleError } from '@/lib/utils/battle/store';
import type { BattleParticipant } from '@/types/battle';
import type { TextRef } from '@/types/text';

export const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

export function requireCanon(ctx: BattleMutationContext): void {
    if (editionOf(ctx.meta.rules).actionsModel !== 'canon')
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.MOMENTUM_UNSUPPORTED
        );
}

/** Replaces the changed participants and logs one line against `actor` */
export function applyChanges(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    changed: BattleParticipant[],
    line: TextRef
): MutationResult {
    const byId = new Map(changed.map((p) => [p.basicInfo.id, p]));

    return {
        participants: ctx.participants.map(
            (p) => byId.get(p.basicInfo.id) ?? p
        ),
        pending: ctx.pending,
        events: [
            battleActionToEvent(
                newBattleAction(
                    actor,
                    'ability',
                    {
                        battleId: ctx.scene.id,
                        round: ctx.scene.round,
                        targets: changed,
                    },
                    { actionDetails: {}, ...logFields(line) }
                )
            ),
        ],
    };
}
