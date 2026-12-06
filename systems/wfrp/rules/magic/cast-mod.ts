import {
    castValueOr,
    collectModifiers,
    feetBetween,
    feetToCells,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

type CastModEffect = Extract<WfrpEffect, { kind: 'wfrpCastMod' }>;

export function wfrpCastModSl(
    ps: readonly BattleParticipant[],
    id: string,
    direction: CastModEffect['direction']
): number {
    const { entries } = collectModifiers([...ps], id, {
        systemKind: 'wfrpCastMod',
    });

    const bearer = ps.find((p) => p.basicInfo.id === id);

    let sl = 0;

    for (const e of entries) {
        const effect = e.effect as CastModEffect | undefined;

        if (effect?.direction === direction && effect.rangeFt === undefined)
            sl += bearer ? castValueOr(effect.sl, bearer, [-6, 6]) : 0;
    }

    return sl;
}

interface CastArea {
    occupants?: readonly string[];
    targets?: readonly GridPoint[];
    map?: BattleMapConfig | null;
    rules?: Ruleset;
}

const cellsMatch = (p: BattleParticipant, cells: readonly GridPoint[]) => {
    const at = p.battleData.position;

    return !!at && cells.some((t) => t.x === at.x && t.y === at.y);
};

/** Without a map only the owner's own cell counts; with one, anyone in the area (or the aimed cells) within `range` */
function covers(
    owner: BattleParticipant,
    inside: readonly BattleParticipant[],
    area: CastArea,
    range: number
): boolean {
    if (inside.includes(owner)) return true;

    const { map, rules } = area;

    if (!map || !rules) return false;

    const feet =
        inside.length > 0
            ? Math.min(
                  ...inside.map(
                      (p) => feetBetween(owner, p, map, rules) ?? Infinity
                  )
              )
            : (feetToCells(owner, area.targets ?? [], map, rules) ?? Infinity);

    return feet <= range;
}

/** The ranged `incoming` auras the bearer itself owns that cover the area */
function auraSl(
    ps: readonly BattleParticipant[],
    owner: BattleParticipant,
    inside: readonly BattleParticipant[],
    area: CastArea
): number {
    const { entries } = collectModifiers([...ps], owner.basicInfo.id, {
        systemKind: 'wfrpCastMod',
    });

    let sl = 0;

    for (const e of entries) {
        const effect = e.effect as CastModEffect | undefined;

        if (
            e.ownerId !== owner.basicInfo.id ||
            effect?.direction !== 'incoming' ||
            effect.rangeFt === undefined
        )
            continue;

        if (covers(owner, inside, area, castValueOr(effect.rangeFt, owner, [5, 120])))
            sl += castValueOr(effect.sl, owner, [-6, 6]);
    }

    return sl;
}

/** The strongest `incoming` SL among the occupants of the cast area and the ranged auras covering it (a ward stacks neither per bearer nor per cell) */
export function incomingCastSl(
    ps: readonly BattleParticipant[],
    area: CastArea
): number {
    const { occupants, targets } = area;

    const inside = occupants
        ? ps.filter((p) => occupants.includes(p.basicInfo.id))
        : ps.filter((p) => !!targets && cellsMatch(p, targets));

    let strongest = 0;

    const consider = (sl: number) => {
        if (Math.abs(sl) > Math.abs(strongest)) strongest = sl;
    };

    for (const p of inside)
        consider(wfrpCastModSl(ps, p.basicInfo.id, 'incoming'));

    for (const p of ps) consider(auraSl(ps, p, inside, area));

    return strongest;
}
