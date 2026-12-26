import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    cellKey,
    footprint,
    footprintDistance,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface SuppressCtx {
    map: BattleMapConfig | null | undefined;
    participants: BattleParticipant[];
    rules: Pick<Ruleset, 'system'>;
}

function suppressorOwners(
    { map, participants, rules }: SuppressCtx,
    p: BattleParticipant
): string[] {
    const here = p.battleData.position;

    if (!map || !here || !isOnMap(p)) return [];

    const grid = gridOf(map);

    const size = footprintSizeOf(p, grid);

    const at = footprint(here, size, grid);

    const owners: string[] = [];

    const zones = Object.entries(map.spellZones ?? {}).filter(
        ([, z]) => z.suppress === 'magic'
    );

    if (zones.length > 0) {
        const ids = new Map(zones.map(([id, z]) => [id, z.casterId]));

        for (const c of at) {
            const zoneId = map.terrain?.[cellKey(c)]?.zoneId;

            const owner = zoneId && ids.get(zoneId);

            if (owner) owners.push(owner);
        }
    }

    const cellFeet = cellFeetOf(rules);

    for (const bearer of participants) {
        const bearerAt = bearer.battleData.position;

        if (!isActive(bearer) || !bearerAt || !isOnMap(bearer)) continue;

        for (const e of bearer.battleData.activeEffects) {
            const zone = e.anchoredZone;

            if (zone?.suppress !== 'magic') continue;

            const reach =
                footprintDistance(
                    footprint(bearerAt, footprintSizeOf(bearer, grid), grid),
                    at,
                    grid
                ) * cellFeet;

            if (reach <= zone.radiusFeet) owners.push(zone.casterId);
        }
    }

    return owners;
}

export function hasSuppressZone({
    map,
    participants,
}: Pick<SuppressCtx, 'map' | 'participants'>): boolean {
    return (
        Object.values(map?.spellZones ?? {}).some(
            (z) => z.suppress === 'magic'
        ) ||
        participants.some((p) =>
            p.battleData.activeEffects.some(
                (e) => e.anchoredZone?.suppress === 'magic'
            )
        )
    );
}

export const suppressedAt = (
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    p: BattleParticipant,
    rules: SuppressCtx['rules']
): boolean => suppressorOwners({ map, participants, rules }, p).length > 0;

const isSpellEffect = (e: ActiveEffect) =>
    !!e.abilityKey?.startsWith('spell:') && !!e.source;

/** Undefined when nothing suppresses `p`, so collectModifiers pays nothing */
export function suppressionFilter(
    ctx: SuppressCtx,
    p: BattleParticipant
): ((effect: ActiveEffect) => boolean) | undefined {
    if (!hasSuppressZone(ctx)) return undefined;

    const owners = suppressorOwners(ctx, p);

    if (owners.length === 0) return undefined;

    return (e) =>
        isSpellEffect(e) && owners.some((o) => o !== e.source?.participantId);
}

export const isSuppressedEffect = (
    effect: ActiveEffect,
    p: BattleParticipant,
    ctx: SuppressCtx
): boolean => suppressionFilter(ctx, p)?.(effect) ?? false;

export function suppressConditionsEffect(
    target: BattleParticipant,
    { conditions, rounds }: { conditions: readonly string[]; rounds: number },
    round: number
): BattleParticipant {
    const until = round + rounds - 1;

    let changed = false;

    const activeEffects = target.battleData.activeEffects.map((e) => {
        if (
            e.type !== 'condition' ||
            !e.effects.some((m) => conditions.includes(m.type))
        )
            return e;

        changed = true;

        return { ...e, suppressedUntil: until };
    });

    return changed
        ? { ...target, battleData: { ...target.battleData, activeEffects } }
        : target;
}

export function liftExpiredSuppression(
    p: BattleParticipant,
    round: number
): BattleParticipant {
    const effects = p.battleData.activeEffects;

    if (
        !effects.some(
            (e) => e.suppressedUntil !== undefined && e.suppressedUntil < round
        )
    )
        return p;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: effects.map((e) => {
                if (
                    e.suppressedUntil === undefined ||
                    e.suppressedUntil >= round
                )
                    return e;

                const { suppressedUntil: _lift, ...rest } = e;

                return rest;
            }),
        },
    };
}
