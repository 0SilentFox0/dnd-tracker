import { inPlay } from '@/lib/utils/battle/kit';
import { isGroupMember, psychBlocked } from '@/systems/wfrp/rules/public';
import { isAfraid } from '@/systems/wfrppsychology/rules/fear';
import { isFrenzied } from '@/systems/wfrppsychology/rules/frenzy';
import { compelTargets, groupsOf } from '@/systems/wfrppsychology/rules/passions/table';
import { psychologyState, withPsychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const isAnimosity = (e: { kind?: string }) => e.kind === 'animosity';

/** Unresolved Animosity (p183): a Fear or Terror felt, a Frenzy, or an empty field outweighs it */
export function animosityDue(
    ps: BattleParticipant[],
    p: BattleParticipant,
    map?: BattleMapConfig | null
): { key: string; group: string }[] {
    if (
        !inPlay(p) ||
        isFrenzied(p) ||
        isAfraid(p) ||
        psychBlocked(ps, p.basicInfo.id, 'animosity')
    )
        return [];

    return Object.entries(psychologyState(p).compelled ?? {}).flatMap(([key, e]) =>
        isAnimosity(e) && compelTargets(ps, p, e, map).length > 0
            ? [{ key, group: e.group }]
            : []
    );
}

const without = (
    p: BattleParticipant,
    drop: (key: string, e: { group: string; kind?: string }) => boolean
): BattleParticipant => {
    const left = Object.fromEntries(
        Object.entries(psychologyState(p).compelled ?? {}).filter(
            ([k, e]) => !drop(k, e)
        )
    );

    return withPsychologyState(p, {
        compelled: Object.keys(left).length ? left : undefined,
    });
};

/** Insulting, provoking or attacking the disliked group spends the urge: the fighter stands them for a while (p183) */
export const ventAnimosity = (
    p: BattleParticipant,
    group?: string
): BattleParticipant =>
    without(p, (_, e) => isAnimosity(e) && (!group || e.group === group));

/** A strike at a member of the disliked group vents the Animosity */
export function ventOnAttack(
    ps: BattleParticipant[],
    attackerId: string,
    defender: BattleParticipant
): BattleParticipant[] {
    const attacker = ps.find((p) => p.basicInfo.id === attackerId);

    if (!attacker) return ps;

    const hit = Object.values(psychologyState(attacker).compelled ?? {}).filter(
        (e) => isAnimosity(e) && isGroupMember(attacker, defender, e.group)
    );

    return hit.length
        ? ps.map((p) =>
              p === attacker
                  ? without(
                        p,
                        (_, e) =>
                            isAnimosity(e) &&
                            hit.some((h) => h.group === e.group)
                    )
                  : p
          )
        : ps;
}

/** GM override: drops a failed Hatred or Animosity test without the urge being acted on */
export const releasePassion = (
    p: BattleParticipant,
    key: string
): BattleParticipant => without(p, (k) => k === key);

/** Fellowship tests against the disliked group are at Disadvantage (p183) */
export const animosityToward = (
    actor: BattleParticipant,
    target: BattleParticipant
): boolean => groupsOf(actor, 'animosity').some((g) => isGroupMember(actor, target, g));
