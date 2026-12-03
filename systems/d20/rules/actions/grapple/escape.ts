import {
    escapeAgainstDc,
    escapeContest,
    escapeWithAbility,
} from './contest';
import type { GrappleActionInput, GrappleActionResult } from './types';

import {
    findParticipant,
    joinLines,
    removeEffects,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function escapableEffect(
    actor: BattleParticipant
): ActiveEffect | undefined {
    const conditions = actor.battleData.activeEffects.filter(
        (e) => e.type === 'condition'
    );

    return (
        actor.battleData.activeEffects.find((e) => e.offMap?.escape) ??
        conditions.find((e) => e.effects[0]?.type === 'grappled') ??
        conditions.find(
            (e) =>
                e.effects[0]?.type === 'restrained' && e.escapeDc !== undefined
        )
    );
}

const abilityPrefix = (key: string | undefined) => key?.split('#')[0];

export function runEscape(
    input: Omit<GrappleActionInput, 'targetId'>
): GrappleActionResult {
    const { actor, participants, rules } = input;

    const target = escapableEffect(actor);

    const name = actor.basicInfo.name;

    const grappled = target?.effects[0]?.type === 'grappled';

    const sourceId = target?.source?.participantId;

    const grappler = sourceId
        ? findParticipant(participants, sourceId)
        : undefined;

    const offMapEscape = target?.offMap?.escape;

    const check = offMapEscape
        ? escapeWithAbility({
              escaper: actor,
              ability: offMapEscape.ability,
              dc: offMapEscape.dc,
              participants,
              rules,
              rng: input.rng,
          })
        : target?.escapeDc !== undefined
            ? escapeAgainstDc({
                  escaper: actor,
                  dc: target.escapeDc,
                  participants,
                  rules,
                  rng: input.rng,
              })
            : grappler && grappled
              ? escapeContest({
                    escaper: actor,
                    grappler,
                    participants,
                    rules,
                    rng: input.rng,
                })
              : { success: true, message: '' as LogLine };

    const tail = check.message ? joinLines([' ', check.message]) : '';

    if (!check.success)
        return {
            participants,
            message: textRef('battleActions.grapple.escapeFail', {
                name,
                tail,
            }),
        };

    if (offMapEscape && target) {
        const key = abilityPrefix(target.abilityKey);

        const { participant } = removeEffects(
            actor,
            (e) =>
                e.id === target.id ||
                (!!e.offMap &&
                    !!key &&
                    abilityPrefix(e.abilityKey) === key &&
                    e.source?.participantId === target.source?.participantId)
        );

        return {
            participants: replaceParticipant(participants, participant),
            message: textRef('battleActions.grapple.escapeFree', { name, tail }),
        };
    }

    const prefix = abilityPrefix(target?.abilityKey);

    const { participant } = removeEffects(actor, (e) => {
        if (e === target || e.id === target?.id) return true;

        if (e.type !== 'condition') return false;

        const sameSource = !sourceId || e.source?.participantId === sourceId;

        if (grappled && e.effects[0]?.type === 'grappled' && sameSource)
            return true;

        return (
            e.effects[0]?.type === 'restrained' &&
            !!prefix &&
            e.source?.participantId === sourceId &&
            abilityPrefix(e.abilityKey) === prefix
        );
    });

    return {
        participants: replaceParticipant(participants, participant),
        message: textRef('battleActions.grapple.escapeFree', { name, tail }),
    };
}
