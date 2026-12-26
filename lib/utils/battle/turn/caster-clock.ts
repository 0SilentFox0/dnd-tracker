import { CombatStatus } from '@/lib/constants/battle';
import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import { isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import { effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

type Ends = 'casterTurnStart' | 'casterTurnEnd';

const endsOf = (e: SpellEffect, option = 0): Ends | undefined => {
    if (e.kind === 'chooseOne') return endsOf(e.options[option], option);

    if (e.kind === 'when')
        return [...e.then, ...(e.else ?? [])]
            .map((x) => endsOf(x as SpellEffect, option))
            .find(Boolean);

    return 'duration' in e
        ? (e.duration as { ends?: Ends } | undefined)?.ends
        : undefined;
};

/** Puts the fresh effects whose text names the caster's turn on the caster's clock instead of the bearer's */
export function clockByCaster(
    before: BattleParticipant[],
    after: BattleParticipant[],
    cast: {
        effects: SpellEffect[];
        abilityKey: string;
        casterId: string;
        optionIndex?: number;
    }
): BattleParticipant[] {
    const { effects, abilityKey, casterId, optionIndex } = cast;

    const byKey = new Map<string, Ends>(
        effects.flatMap((e, i) => {
            const ends = endsOf(e, optionIndex);

            return ends ? [[`${abilityKey}#${i}`, ends] as const] : [];
        })
    );

    if (!byKey.size) return after;

    const known = new Set(before.flatMap((p) => p.battleData.activeEffects));

    return after.map((p) => {
        const clockOf = (e: ActiveEffect) =>
            p.basicInfo.id === casterId || known.has(e)
                ? undefined
                : byKey.get(e.abilityKey?.split('@')[0] ?? '');

        if (!p.battleData.activeEffects.some(clockOf)) return p;

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: p.battleData.activeEffects.map((e) => {
                    const ends = clockOf(e);

                    if (!ends) return e;

                    const {
                        armed: _armed,
                        countdownAtTurnStart: _start,
                        ...rest
                    } = e;

                    return {
                        ...rest,
                        clock: {
                            id: casterId,
                            at:
                                ends === 'casterTurnStart'
                                    ? ('turnStart' as const)
                                    : ('turnEnd' as const),
                        },
                    };
                }),
            },
        };
    });
}

/** At 0 hit points a turn still comes (death saves), only nothing is done in it */
export const getsTurns = (p: BattleParticipant): boolean =>
    p.combatStats.status !== CombatStatus.DEAD && !isEscaped(p);

/** Both boundaries of a turn the initiative walks past */
export function passCasterTurn(
    participants: BattleParticipant[],
    actorId: string
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const start = tickCasterClocks(participants, actorId, 'turnStart');

    const end = tickCasterClocks(start.participants, actorId, 'turnEnd');

    return {
        participants: end.participants,
        messages: [...start.messages, ...end.messages],
    };
}

/**
 * One turn boundary of `actorId`. An end-of-turn clock is armed by the start of that turn, so the turn of the cast does not count;
 * a caster who gets no turn at all (dead, fled, removed) holds nothing past the next turn end.
 */
export function tickCasterClocks(
    participants: BattleParticipant[],
    actorId: string,
    at: 'turnStart' | 'turnEnd'
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const expired: LogLine[] = [];

    const turnHolders = new Set(
        participants.filter(getsTurns).map((p) => p.basicInfo.id)
    );

    const due = (e: ActiveEffect) =>
        !!e.clock &&
        ((at === 'turnEnd' && !turnHolders.has(e.clock.id)) ||
            (e.clock.id === actorId &&
                e.clock.at === at &&
                e.duration <= 1 &&
                (at === 'turnStart' || !!e.armed)));

    const step = (e: ActiveEffect): ActiveEffect => {
        if (e.clock?.id !== actorId) return e;

        if (e.clock.at === 'turnEnd' && at === 'turnStart')
            return { ...e, armed: true };

        if (e.clock.at !== at || (at === 'turnEnd' && !e.armed)) return e;

        const { armed: _armed, ...rest } = e;

        return { ...rest, duration: e.duration - 1 };
    };

    const next = participants.map((p) => {
        if (!p.battleData.activeEffects.some((e) => e.clock)) return p;

        const { participant, removed } = removeEffects(p, due);

        expired.push(...removed.filter(due).map(effectName));

        return {
            ...participant,
            battleData: {
                ...participant.battleData,
                activeEffects: participant.battleData.activeEffects.map(step),
            },
        };
    });

    return {
        participants: next,
        messages: expired.length
            ? [
                  textRef('battleLog.turn.effectsEnded', {
                      names: joinLines(expired, ', '),
                  }),
              ]
            : [],
    };
}
