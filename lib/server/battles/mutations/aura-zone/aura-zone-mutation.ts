import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { auraZoneSchema } from '@/lib/schemas/battle/battles';
import { participantNames } from '@/lib/utils/abilities/engine/core/participants';
import {
    applyAuraZone,
    areaAuras,
    zoneCandidates,
} from '@/lib/utils/abilities/engine/effects/area-aura';
import { requireActor } from '@/lib/utils/battle/common/control';
import { logFields } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { forcedSkipsTurn } from '@/lib/utils/battle/turn/free-turn';
import { unseenTargetIds } from '@/lib/utils/battle/validation/unseen-targets';

export type AuraZoneBody = z.infer<typeof auraZoneSchema>;

export function auraZoneMutation(
    ctx: BattleMutationContext,
    data: AuraZoneBody
): MutationResult {
    const owner = requireActor(ctx, data.participantId, {
        missing: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        forbidden: API_ERRORS.FORBIDDEN,
        inactive: { code: 'participant_dead', message: REJECT.cannotAct },
    });

    const aura = areaAuras(owner).find((a) => a.id === data.auraId);

    if (!aura)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_NO_SUCH_AURA
        );

    assertCanAct(ctx, owner.basicInfo.id);

    const current = ctx.participants[ctx.scene.turnIndex]?.basicInfo.id;

    // the forced action outlives its turn until the owner's next one
    if (
        current === owner.basicInfo.id &&
        forcedSkipsTurn(owner.battleData.forcedAction?.action)
    )
        throw new BattleRuleError('action_used', REJECT.panicSkip);

    if (!ctx.isDM && owner.battleData.auraZones?.[aura.id] === ctx.scene.round)
        throw new BattleRuleError(
            'action_used',
            API_ERRORS.BATTLE_AURA_ZONE_CHOSEN
        );

    const targetIds = [...new Set(data.targetIds)];

    const allowed = new Set(
        zoneCandidates(ctx.participants, owner, aura.target).map(
            (p) => p.basicInfo.id
        )
    );

    const unseen = unseenTargetIds(ctx, ctx.participants, owner);

    if (targetIds.some((id) => !allowed.has(id) || unseen.has(id)))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_TARGET_OUT_OF_SIDE
        );

    const participants = applyAuraZone(
        ctx.participants,
        owner,
        aura,
        targetIds,
        ctx.scene.round
    );

    const who = targetIds.length
        ? participantNames(ctx.participants, targetIds)
        : textRef('battleLog.aura.nobody');

    const zoneText = logFields(
        textRef('battleLog.aura.inZone', { ability: aura.ability.name, who })
    );

    return {
        participants,
        pending: ctx.pending,
        events: [
            {
                type: 'ability',
                round: ctx.scene.round,
                actorId: owner.basicInfo.id,
                resultText: zoneText.resultText,
                details: {
                    actorName: owner.basicInfo.name,
                    actorSide: owner.basicInfo.side,
                    actionDetails: {
                        abilityKey: aura.ability.key,
                        skillName: aura.ability.name,
                    },
                    ...(zoneText.log && { log: zoneText.log }),
                },
            },
        ],
    };
}
