import { inPlay, isHostile,resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { isGroupMember, isOwnKind, type PassionKind, psychBlocked, traitEffects } from '@/systems/wfrp/rules/public';
import { psychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export const HATRED_SL_BONUS = 1;

interface Passion {
    passion: PassionKind;
    group?: string;
    slAfterKill?: 2;
}

/** `ps` lets battle-wide aura flags (an ally's Hearth Cheer) block a Hatred of `p` */
export const passionsOf = (
    p: BattleParticipant,
    ps: readonly BattleParticipant[] = [p]
): Passion[] =>
    traitEffects(resolvedAbilitiesOf(p)).flatMap((e) =>
        e.kind === 'wfrpPassion' &&
        (e.passion === 'frenzy' || !psychBlocked(ps, p.basicInfo.id, e.passion))
            ? [
                  {
                      passion: e.passion,
                      ...(e.group && { group: e.group }),
                      ...(e.slAfterKill && { slAfterKill: e.slAfterKill }),
                  },
              ]
            : []
    );

export const groupsOf = (p: BattleParticipant, kind: PassionKind): string[] =>
    passionsOf(p).flatMap((x) =>
        x.passion === kind && x.group ? [x.group] : []
    );

/** Hatred: +1 SL on melee and ranged tests against the group (p184) */
export const hatesTarget = (
    attacker: BattleParticipant,
    target: BattleParticipant
): boolean => groupsOf(attacker, 'hatred').some((g) => isGroupMember(attacker, target, g));

/** Hatred SL against the target: +1, or +2 once the fighter has killed a member of a group whose Hatred says so (p227) */
export function hatredSl(
    attacker: BattleParticipant,
    target: BattleParticipant
): number {
    const killed = psychologyState(attacker).hatredKill;

    const hated = passionsOf(attacker).filter(
        (x) => x.passion === 'hatred' && x.group && isGroupMember(attacker, target, x.group)
    );

    if (hated.length === 0) return 0;

    return hated.some((x) => x.slAfterKill && x.group === killed)
        ? HATRED_SL_BONUS + 1
        : HATRED_SL_BONUS;
}

/** Group members on the field that stir the passion: foes, and for Animosity toward the own kind the kin on the same side too */
export const compelTargets = (
    ps: BattleParticipant[],
    actor: BattleParticipant,
    { group, kind }: { group: string; kind?: PassionKind },
    map?: BattleMapConfig | null
): BattleParticipant[] =>
    ps.filter(
        (o) =>
            o.basicInfo.id !== actor.basicInfo.id &&
            inPlay(o) &&
            ((kind === 'animosity' && isOwnKind(group)) ||
                isHostile(map, actor, o)) &&
            isGroupMember(actor, o, group)
    );
