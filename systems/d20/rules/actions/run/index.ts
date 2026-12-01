import { API_ERRORS } from '@/lib/constants/api-errors';
import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { reject } from '@/lib/utils/battle/actions/errors';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import type {
    RunCoreActionInput,
    RunCoreActionResult,
} from '@/lib/utils/battle/actions/types';
import {
    hasPoolAttack,
    spendFromPool,
} from '@/lib/utils/battle/attack/attacks-left';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant/helpers';
import { restrictedActionBlock } from '@/lib/utils/battle/participant/restricted-actions';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import {
    coreActionCost,
    isAttackAction,
    validateCoreAction,
} from '@/systems/d20/rules/actions/availability';
import type { CoreActionKey } from '@/systems/d20/rules/actions/keys';
import {
    type ActionContext,
    CORE_ACTION_HANDLERS,
} from '@/systems/d20/rules/actions/run/handlers';
import type { CoreActionBody } from '@/systems/d20/rules/actions/schema';
import { readiedAttack } from '@/systems/d20/rules/reactions/readied';
import type { BattleParticipant } from '@/types/battle';

function spendAction(
    actor: BattleParticipant,
    participants: BattleParticipant[],
    key: CoreActionKey
): BattleParticipant {
    const attack = isAttackAction(key);

    if (
        !(attack && hasPoolAttack(actor)) &&
        actor.actionFlags.hasUsedAction
    )
        throw ruleErrorOf('action_used', actionReason('actionUsed'));

    return attack
        ? spendFromPool(actor, participants)
        : applyMainActionUsed(actor);
}

function spendForCost(
    actor: BattleParticipant,
    participants: BattleParticipant[],
    key: CoreActionKey
): BattleParticipant {
    const cost = coreActionCost(key, actor, participants);

    if (cost === 'bonusAction' && actor.actionFlags.hasUsedBonusAction)
        throw ruleErrorOf('action_used', actionReason('bonusUsed'));

    if (cost === 'action') {
        const attack = isAttackAction(key);

        // Extra Attack swings belong to the already-spent action, not the restricted one.
        const restricted =
            attack && hasPoolAttack(actor)
                ? null
                : restrictedActionBlock(actor, attack ? 'attack1' : key);

        if (restricted) throw ruleErrorOf('action_rejected', restricted);

        return spendAction(actor, participants, key);
    }

    if (cost !== 'bonusAction') return actor;

    return applyBonusActionUsed(actor);
}

export function runCoreAction(
    input: Omit<RunCoreActionInput, 'body'> & { body: CoreActionBody }
): RunCoreActionResult {
    const { body, participants, map, round, rules, rng } = input;

    const actor = findParticipant(participants, body.participantId);

    if (!actor) return reject(API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE);

    if (body.action === 'readiedAttack')
        return readiedAttack(input, actor, body.targetId);

    const name = actor.basicInfo.name;

    const spent = spendForCost(actor, participants, body.action);

    const invalid = validateCoreAction(
        body.action,
        actor,
        participants,
        map,
        rules,
        'targetId' in body ? body.targetId : undefined
    );

    if (invalid) return reject(invalid);

    const actionName = dynamicTextRef(
        `battleCommon.coreActions.${body.action}`
    );

    const ctx: ActionContext = {
        actor,
        spent,
        participants,
        map,
        round,
        rules,
        rng,
        name,
        actionName,
        done: (icon, next, tail = '') => ({
            participants: replaceParticipant(participants, next),
            messages: [
                textRef('battleActions.core.done', {
                    icon,
                    name,
                    action: actionName,
                    tail,
                }),
            ],
        }),
    };

    const handler = CORE_ACTION_HANDLERS[body.action] as (
        ctx: ActionContext,
        body: CoreActionBody
    ) => RunCoreActionResult;

    return handler(ctx, body);
}
