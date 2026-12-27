import { type ActionContext } from './handler-context';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { Ruleset } from '@/lib/utils/battle/kit';
import {
    actionReason,
    applyBonusActionUsed,
    applyMainActionUsed,
    canPay,
    dynamicTextRef,
    findParticipant,
    hasPoolAttack,
    replaceParticipant,
    ruleErrorOf,
    type RunCoreActionInput,
    type RunCoreActionResult,
    spendFromPool,
    textRef,
} from '@/lib/utils/battle/kit';
import { restrictedActionBlock } from '@/lib/utils/systems-kit/battle';
import {
    coreActionCost,
    isAttackAction,
    validateCoreAction,
} from '@/systems/d20/rules/actions/availability';
import { reject } from '@/systems/d20/rules/actions/errors';
import type { CoreActionKey } from '@/systems/d20/rules/actions/keys';
import { CORE_ACTION_HANDLERS } from '@/systems/d20/rules/actions/run/handlers';
import type { CoreActionBody } from '@/systems/d20/rules/actions/schema';
import { readiedAttack } from '@/systems/d20/rules/reactions/readied';
import type { BattleParticipant } from '@/types/battle';

function spendAction(
    actor: BattleParticipant,
    participants: BattleParticipant[],
    key: CoreActionKey,
    rules: Ruleset
): BattleParticipant {
    const attack = isAttackAction(key);

    const use = attack ? 'attack' : (`action:${key}` as const);

    if (
        !(attack && hasPoolAttack(actor)) &&
        !canPay(actor, { kind: 'main', use }, rules)
    )
        throw ruleErrorOf('action_used', actionReason('actionUsed'));

    return attack
        ? spendFromPool(actor, participants, rules)
        : applyMainActionUsed(actor, rules, use);
}

function spendForCost(
    actor: BattleParticipant,
    participants: BattleParticipant[],
    key: CoreActionKey,
    rules: Ruleset
): BattleParticipant {
    const cost = coreActionCost(key, actor, participants);

    if (
        cost === 'bonusAction' &&
        !canPay(actor, { kind: 'minor', use: `action:${key}` }, rules)
    )
        throw ruleErrorOf('action_used', actionReason('bonusUsed'));

    if (cost === 'action') {
        const attack = isAttackAction(key);

        // Extra Attack swings belong to the already-spent action, not the restricted one.
        const restricted =
            attack && hasPoolAttack(actor)
                ? null
                : restrictedActionBlock(actor, attack ? 'attack1' : key, rules);

        if (restricted) throw ruleErrorOf('action_rejected', restricted);

        return spendAction(actor, participants, key, rules);
    }

    if (cost !== 'bonusAction') return actor;

    return applyBonusActionUsed(actor, rules, `action:${key}`);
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

    const spent = spendForCost(actor, participants, body.action, rules);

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
