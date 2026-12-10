import { inPlay, isHostile,resolvedAbilitiesOf } from '@/lib/utils/battle/kit';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { PassionKind } from '@/systems/wfrp/rules/trait-kinds';
import { psychBlocked } from '@/systems/wfrp/rules/traits/passions/blocked';
import { traitEffects } from '@/systems/wfrp/rules/traits/read';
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

const canonical = (word: string): string =>
    word
        .replace(/ves$/, 'f')
        .replace(/ies$/, 'y')
        .replace(/(ch|sh|x|z)es$/, '$1')
        .replace(/([^s])s$/, '$1');

const wordsOf = (s: string): string[] =>
    s
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map(canonical);

export const norm = (s: string) => wordsOf(s).join(' ');

const GROUP_EXACT = '=';

/** Group key matching exactly the normalised race or creature type (`=Goblin`); plain strings keep the legacy whole-word match */
export const groupKey = (label: string): string =>
    `${GROUP_EXACT}${wordsOf(label).join(' ')}`;

export const groupLabel = (group: string): string =>
    group.startsWith(GROUP_EXACT) ? group.slice(1) : group;

/** A group names a race or creature type, singular or plural (never the display name): `=key` is an exact match, a plain name matches whole words */
export function inGroup(p: BattleParticipant, group: string): boolean {
    const exact = group.startsWith(GROUP_EXACT);

    const g = wordsOf(exact ? group.slice(1) : group);

    return (
        g.length > 0 &&
        [p.abilities.race, p.abilities.creatureType].some((x) => {
            const w = x ? wordsOf(x) : [];

            return exact
                ? w.length === g.length && g.every((gw, j) => w[j] === gw)
                : w.some((_, i) => g.every((gw, j) => w[i + j] === gw));
        })
    );
}

export const groupsOf = (p: BattleParticipant, kind: PassionKind): string[] =>
    passionsOf(p).flatMap((x) =>
        x.passion === kind && x.group ? [x.group] : []
    );

/** Hatred: +1 SL on melee and ranged tests against the group (p184) */
export const hatesTarget = (
    attacker: BattleParticipant,
    target: BattleParticipant
): boolean => groupsOf(attacker, 'hatred').some((g) => inGroup(target, g));

/** Hatred SL against the target: +1, or +2 once the fighter has killed a member of a group whose Hatred says so (p227) */
export function hatredSl(
    attacker: BattleParticipant,
    target: BattleParticipant
): number {
    const killed = wfrpState(attacker).hatredKill;

    const hated = passionsOf(attacker).filter(
        (x) => x.passion === 'hatred' && x.group && inGroup(target, x.group)
    );

    if (hated.length === 0) return 0;

    return hated.some((x) => x.slAfterKill && x.group === killed)
        ? HATRED_SL_BONUS + 1
        : HATRED_SL_BONUS;
}

/** Hated group members still on the field */
export const compelTargets = (
    ps: BattleParticipant[],
    actor: BattleParticipant,
    group: string,
    map?: BattleMapConfig | null
): BattleParticipant[] =>
    ps.filter(
        (o) =>
            o !== actor &&
            inPlay(o) &&
            isHostile(map, actor, o) &&
            inGroup(o, group)
    );
