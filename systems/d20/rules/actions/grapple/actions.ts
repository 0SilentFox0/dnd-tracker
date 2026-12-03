import { contest } from './contest';
import { grappleKey } from './links';
import type { GrappleActionInput, GrappleActionResult } from './types';

import { reject } from '@/lib/utils/battle/actions/errors';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import { pushAway } from '@/lib/utils/battle/grid/push';
import {
    conditionSourceIds,
    coreTimedKey,
    findParticipant,
    hasCondition,
    joinLines,
    PERMANENT_ROUNDS,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import { tooBigToHold } from '@/systems/d20/rules/actions/size-limit';
import { D20_CONDITION_SET } from '@/systems/d20/rules/conditions';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function applyHeld(
    input: GrappleActionInput,
    target: BattleParticipant,
    key: 'grappled' | 'prone',
    timedKey: string
) {
    const { actor, participants, rules, round } = input;

    return D20_CONDITION_SET.apply(participants, target.basicInfo.id, {
        key,
        rounds: PERMANENT_ROUNDS,
        permanent: true,
        source: {
            participantId: actor.basicInfo.id,
            name: actor.basicInfo.name,
        },
        sourceName: actor.basicInfo.name,
        timedKey,
        round,
        rules,
    });
}

const targetOf = (input: GrappleActionInput) =>
    findParticipant(input.participants, input.targetId) ??
    reject(actionReason('targetMissing'));

export function runGrapple(input: GrappleActionInput): GrappleActionResult {
    const { actor, participants, rules } = input;

    const target = targetOf(input);

    const name = actor.basicInfo.name;

    if (tooBigToHold(actor, target))
        return reject(actionReason('targetTooBig'));

    if (
        hasCondition(target, 'grappled') &&
        conditionSourceIds(target, 'grappled').includes(actor.basicInfo.id)
    )
        return reject(actionReason('alreadyGrappled'));

    const check = contest({
        attacker: actor,
        target,
        participants,
        rules,
        rng: input.rng,
    });

    if (!check.success)
        return {
            participants: check.participants,
            message: textRef('battleActions.grapple.grabFail', {
                name,
                target: target.basicInfo.name,
                check: check.message,
            }),
        };

    const result = applyHeld(
        input,
        target,
        'grappled',
        grappleKey(actor.basicInfo.id)
    );

    return {
        participants: result.participants,
        message: joinLines(
            [
                textRef('battleActions.grapple.grab', {
                    name,
                    check: check.message,
                }),
                ...result.messages,
            ],
            '; '
        ),
    };
}

export function runShove(
    input: GrappleActionInput & { mode: 'prone' | 'push' }
): GrappleActionResult {
    const { actor, participants, rules, map, mode } = input;

    const target = targetOf(input);

    if (mode === 'push' && !map) return reject(actionReason('pushNeedsMap'));

    if (tooBigToHold(actor, target))
        return reject(actionReason('targetTooBig'));

    const name = actor.basicInfo.name;

    const check = contest({
        attacker: actor,
        target,
        participants,
        rules,
        rng: input.rng,
    });

    if (!check.success)
        return {
            participants: check.participants,
            message: textRef('battleActions.grapple.shoveFail', {
                name,
                target: target.basicInfo.name,
                check: check.message,
            }),
        };

    const messages: LogLine[] = [
        textRef('battleActions.grapple.shove', { name, check: check.message }),
    ];

    const from = actor.battleData.position;

    const at = target.battleData.position;

    const pushed =
        mode === 'push' && from && at && map
            ? pushAway(map, participants, from, target, 1)
            : null;

    if (pushed && pushed.steps > 0) {
        messages.push(
            textRef('battleActions.grapple.pushed', {
                target: target.basicInfo.name,
            })
        );

        return {
            participants: replaceParticipant(participants, {
                ...target,
                battleData: { ...target.battleData, position: pushed.position },
            }),
            message: joinLines(messages, '; '),
        };
    }

    if (mode === 'push')
        messages.push(textRef('battleActions.grapple.pushBlocked'));

    if (hasCondition(target, 'prone'))
        return { participants, message: joinLines(messages, '; ') };

    const result = applyHeld(
        input,
        target,
        'prone',
        coreTimedKey('shove', actor.basicInfo.id)
    );

    return {
        participants: result.participants,
        message: joinLines([...messages, ...result.messages], '; '),
    };
}
