import { z } from 'zod';

import { isCanonDispel, wfrpDispelPersistent } from '@/systems/wfrpmagic/rules/dispel';
import { dispelSpotsOf, isDispelRange } from '@/systems/wfrpmagic/rules/dispel-range';
import {
    endHeldSpell,
    heldSpellsOf,
} from '@/systems/wfrpmagic/rules/held-spells';
import { WFRP_ERRORS } from '@/systems/wfrp/rules/public';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import {
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    findParticipant,
    lineText,
    logFields,
    type MutationResult,
    replaceParticipant,
    requireActor,
} from '@/lib/utils/battle/kit';
import { applyMainActionUsed } from '@/lib/utils/battle/participant/helpers';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { rngOf } from '@/lib/utils/common/rng';

export const dispelSchema = z
    .object({
        participantId: z.string().min(1),
        targetId: z.string().min(1),
        /** Which of the caster's spells; the oldest without it */
        castId: z.string().min(1).optional(),
        mode: z.literal('persistent'),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.literal(true).optional(),
    })
    .strict();

export type DispelBody = z.infer<typeof dispelSchema>;

const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

export function dispelMutation(
    ctx: BattleMutationContext,
    body: DispelBody
): MutationResult {
    const { rules } = ctx.meta;

    if (!isCanonDispel(rules))
        throw new BattleRuleError(
            'invalid_target',
            WFRP_ERRORS.MOMENTUM_UNSUPPORTED
        );

    const dispeller = requireActor(ctx, body.participantId, {
        missing: API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE,
        forbidden: API_ERRORS.FORBIDDEN,
        inactive: { code: 'action_rejected', message: API_ERRORS.ACTION_USED },
    });

    const target = findParticipant(ctx.participants, body.targetId);

    if (!target)
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );

    if (!isDispelRange(dispeller, dispelSpotsOf(target), ctx.meta.map, rules))
        throw reject(WFRP_ERRORS.DISPEL_OUT_OF_RANGE);

    const id = dispeller.basicInfo.id;

    const round = ctx.scene.round;

    assertCanAct(ctx, id);

    if (dispeller.actionFlags.hasUsedAction)
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    const held = heldSpellsOf(target).find(
        (h) => !body.castId || h.castId === body.castId
    );

    if (!held) throw reject(WFRP_ERRORS.DISPEL_NO_TARGET);

    const before = magicState(dispeller).dispelProgress;

    const result = wfrpDispelPersistent({
        dispeller,
        spellName: held.spellName,
        progress:
            before?.targetId === target.basicInfo.id &&
            before.castId === held.castId
                ? before.progress
                : 0,
        cn: held.cn,
        ownSpell: target.basicInfo.id === id,
        rules,
        rng: rngOf(ctx),
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const next = withMagicState(applyMainActionUsed(dispeller), {
        dispelProgress: result.done
            ? undefined
            : {
                  targetId: target.basicInfo.id,
                  castId: held.castId,
                  progress: result.progress,
              },
    });

    const participants = replaceParticipant(ctx.participants, next);

    const action = newBattleAction(
        dispeller,
        'ability',
        { battleId: ctx.scene.id, round, targets: [next] },
        { actionDetails: {}, ...logFields(lineText(result.lines, ' | ')) }
    );

    return {
        participants: result.done
            ? endHeldSpell(participants, target.basicInfo.id, held.castId)
            : participants,
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
    };
}
