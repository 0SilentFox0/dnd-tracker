import { fateLeftOf } from './fate';

import { CombatStatus } from '@/lib/constants/battle';
import { removeEffects, textRef } from '@/lib/utils/battle/kit';
import { participantStats } from '@/systems/wfrp/rules/combat/participant';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const critWoundsOf = (p: BattleParticipant): number =>
    wfrpState(p).critWounds ?? 0;

export const isOutOfFight = (p: BattleParticipant): boolean =>
    wfrpState(p).outOfFight === true;

/** `combat.onRevived`: raised above 0 HP, the fighter leaves the out-of-fight and death-timer states */
export const wfrpOnRevived = (p: BattleParticipant): BattleParticipant =>
    withWfrpState(p, { outOfFight: undefined, dyingRounds: undefined });

/** Not Today (p133): a Fate point turns death into leaving the fight alive; null without Fate */
export function notToday(p: BattleParticipant): BattleParticipant | null {
    const fate = fateLeftOf(p);

    if (fate < 1) return null;

    return withWfrpState(
        {
            ...p,
            combatStats: {
                ...p.combatStats,
                status: CombatStatus.UNCONSCIOUS,
            },
        },
        { fate: fate - 1, outOfFight: true, dyingRounds: undefined }
    );
}

/** Log line when `next` just left the fight through Not Today */
export const notTodayLine = (
    prev: BattleParticipant,
    next: BattleParticipant
): LogLine | null =>
    !isOutOfFight(prev) && isOutOfFight(next)
        ? textRef('battleWfrp.log.fateNotToday', { name: next.basicInfo.name })
        : null;

const kill = (p: BattleParticipant): BattleParticipant =>
    notToday(p) ?? {
        ...p,
        combatStats: { ...p.combatStats, status: CombatStatus.DEAD },
    };

/** Canon5e bookkeeping after a Critical Wound: death rows kill, more crits than TB + unconscious starts the death timer (p172) */
export function recordCritWound(
    p: BattleParticipant,
    death: boolean
): BattleParticipant {
    if (death)
        return kill(withWfrpState(p, { critWounds: critWoundsOf(p) + 1 }));

    const next = withWfrpState(p, { critWounds: critWoundsOf(p) + 1 });

    return startDeathTimer(next);
}

export function startDeathTimer(p: BattleParticipant): BattleParticipant {
    const tb = participantStats(p)?.tb ?? 0;

    if (
        p.combatStats.status !== CombatStatus.UNCONSCIOUS ||
        critWoundsOf(p) <= tb ||
        wfrpState(p).dyingRounds !== undefined ||
        isOutOfFight(p)
    )
        return p;

    return tb <= 0 ? kill(p) : withWfrpState(p, { dyingRounds: tb });
}

/** Suffocation (p169): unconscious at 0 Wounds dies after TB rounds, with no Critical Wounds needed */
export function startSuffocationTimer(p: BattleParticipant): BattleParticipant {
    if (
        p.combatStats.status !== CombatStatus.UNCONSCIOUS ||
        wfrpState(p).dyingRounds !== undefined ||
        isOutOfFight(p)
    )
        return p;

    const tb = participantStats(p)?.tb ?? 0;

    return tb <= 0 ? kill(p) : withWfrpState(p, { dyingRounds: tb });
}

/** One round of the death timer for an unconscious fighter; null when none runs or a stabilising spell holds it */
export function tickDeathTimer(
    p: BattleParticipant,
    round?: number
): { participant: BattleParticipant; died: boolean; left: number } | null {
    const { dyingRounds: left, stabilisedUntil } = wfrpState(p);

    if (left === undefined || isOutOfFight(p)) return null;

    if (
        stabilisedUntil !== undefined &&
        round !== undefined &&
        round < stabilisedUntil
    )
        return null;

    if (left <= 1) {
        const participant = kill(withWfrpState(p, { dyingRounds: undefined }));

        return {
            participant,
            died: participant.combatStats.status === CombatStatus.DEAD,
            left: 0,
        };
    }

    return {
        participant: withWfrpState(p, { dyingRounds: left - 1 }),
        died: false,
        left: left - 1,
    };
}

export const clearDeathTimer = (p: BattleParticipant): BattleParticipant =>
    wfrpState(p).dyingRounds === undefined
        ? p
        : withWfrpState(p, { dyingRounds: undefined });

const CRIT_KEY = 'wfrp:crit:';

type HealOptions = { regrows?: boolean };

/** `wfrp:crit:<row>:<marker>[:<side>]`; null for an amputation, unless the healing regrows limbs */
function healableCrit(e: ActiveEffect, { regrows }: HealOptions) {
    const key = e.abilityKey ?? '';

    if (!key.startsWith(CRIT_KEY)) return null;

    const [, , row, marker, side] = key.split(':');

    return marker === 'amputated' && !regrows
        ? null
        : { wound: `${row}:${side}`, marker };
}

/** The effects of the `n` newest wounds: two wounds of one row stack, so each wound takes one effect per marker */
function newestCritEffects(
    effects: ActiveEffect[],
    n: number,
    options: HealOptions
) {
    const gone = new Set<ActiveEffect>();

    const newestFirst = [...effects].reverse();

    for (let i = 0; i < n; i++) {
        let wound: string | undefined;

        const taken = new Set<string>();

        for (const e of newestFirst) {
            const crit = gone.has(e) ? null : healableCrit(e, options);

            if (!crit) continue;

            wound ??= crit.wound;

            if (crit.wound !== wound || taken.has(crit.marker)) continue;

            taken.add(crit.marker);
            gone.add(e);
        }
    }

    return gone;
}

/** Heals `n` Critical Wounds: the newest crit effects go and a count within TB ends the death timer */
export function healCritWounds(
    p: BattleParticipant,
    n: number,
    options: HealOptions = {}
): BattleParticipant {
    const gone = newestCritEffects(p.battleData.activeEffects, n, options);

    const stripped = removeEffects(p, (e) => gone.has(e)).participant;

    const wounds = Math.max(0, critWoundsOf(stripped) - n);

    const next = withWfrpState(stripped, { critWounds: wounds || undefined });

    return wounds <= (participantStats(next)?.tb ?? 0)
        ? clearDeathTimer(next)
        : next;
}
