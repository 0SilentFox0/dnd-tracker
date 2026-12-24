import { inPlay, type Ruleset } from '@/lib/utils/battle/kit';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { hasCreatureTrait, isSwarm } from '@/systems/wfrp/rules/traits/creature';
import { isAfraid } from '@/systems/wfrp/rules/traits/fear';
import { isFrenzied } from '@/systems/wfrp/rules/traits/frenzy';
import { psychBlocked } from '@/systems/wfrp/rules/traits/passions/blocked';
import { compelTargets, groupsOf } from '@/systems/wfrp/rules/traits/passions/table';
import { inGroup } from '@/systems/wfrp/rules/traits/creature-group';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

/** `rules` lets the canon trait model apply: a Swarm ignores psychology (p357) */
export function isPsychImmune(
    ps: BattleParticipant[],
    id: string,
    rules?: Ruleset
): boolean {
    if (psychBlocked(ps, id, 'fear')) return true;

    const p = ps.find((o) => o.basicInfo.id === id);

    if (!p) return false;

    // Belligerent: no Fear while the fighter holds Momentum (p358)
    if (hasCreatureTrait(p, 'belligerent') && wfrpState(p).momentum === true)
        return true;

    return editionOf(rules).traitModel === 'canon' && isSwarm(p);
}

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

    return Object.entries(wfrpState(p).compelled ?? {}).flatMap(([key, e]) =>
        isAnimosity(e) && compelTargets(ps, p, e.group, map).length > 0
            ? [{ key, group: e.group }]
            : []
    );
}

const without = (
    p: BattleParticipant,
    drop: (key: string, e: { group: string; kind?: string }) => boolean
): BattleParticipant => {
    const left = Object.fromEntries(
        Object.entries(wfrpState(p).compelled ?? {}).filter(
            ([k, e]) => !drop(k, e)
        )
    );

    return withWfrpState(p, {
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

    const hit = Object.values(wfrpState(attacker).compelled ?? {}).filter(
        (e) => isAnimosity(e) && inGroup(defender, e.group)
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
): boolean => groupsOf(actor, 'animosity').some((g) => inGroup(target, g));
