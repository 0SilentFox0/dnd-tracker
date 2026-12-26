import { CombatStatus } from '@/lib/constants/battle';
import { withActiveEffects } from '@/lib/utils/abilities/engine/core/participants';
import { isMarkKey } from '@/lib/utils/abilities/engine/effects/marks';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

/** The cast an effect, zone, object, form or grant hangs on */
export interface CastTag {
    casterId: string;
    castId: string;
}

type Bound = { concentrationOf?: CastTag } | undefined;

const castTagOf = (bound: Bound) => bound?.concentrationOf;

export const immunityKey = (abilityKey: string) => `${abilityKey}:immune`;

export function castIdFor(
    casterId: string,
    spellId: string,
    round: number,
    seq: number
): string {
    return `${casterId}:${spellId}@${round}#${seq}`;
}

const GRANT_KEY = /^cast:(.+):\d+$/;

export const castGrantKey = (castId: string, effectIndex: number): string =>
    `cast:${castId}:${effectIndex}`;

/** The cast that gave the grant, when a cast did */
export const castOfGrantKey = (key: string | undefined): string | undefined =>
    key ? GRANT_KEY.exec(key)?.[1] : undefined;

function castIdTaken(
    ps: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    castId: string
): boolean {
    const zonePrefix = `${castId}@`;

    const sensorPrefix = `${castId}#sensor`;

    return (
        castsOnMap(map).has(castId) ||
        Object.keys(map?.spellZones ?? {}).some((id) =>
            id.startsWith(zonePrefix)
        ) ||
        Object.keys(map?.sensors ?? {}).some((id) =>
            id.startsWith(sensorPrefix)
        ) ||
        ps.some(
            (p) =>
                p.basicInfo.id.startsWith(`inline:${castId}:`) ||
                (p.spellcasting.grants ?? []).some((g) =>
                    g.key?.startsWith(`cast:${castId}:`)
                ) ||
                p.battleData.activeEffects.some(
                    (e) =>
                        e.concentration?.castId === castId ||
                        e.granted?.castId === castId ||
                        castTagOf(e)?.castId === castId
                )
        )
    );
}

export function uniqueCastId(
    ps: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    casterId: string,
    spellId: string,
    round: number
): string {
    let seq = 0;

    while (castIdTaken(ps, map, castIdFor(casterId, spellId, round, seq)))
        seq += 1;

    return castIdFor(casterId, spellId, round, seq);
}

export function castsOnMap(
    map: BattleMapConfig | null | undefined
): Set<string> {
    const ids = new Set<string>();

    const add = (bound: Bound) => {
        const tag = castTagOf(bound);

        if (tag) ids.add(tag.castId);
    };

    for (const z of Object.values(map?.spellZones ?? {})) add(z);

    for (const c of Object.values(map?.terrain ?? {})) add(c.damage);

    for (const s of Object.values(map?.sensors ?? {})) add(s);

    return ids;
}

const putByCast = (e: ActiveEffect, abilityKey: string, casterId: string) =>
    !!e.abilityKey?.startsWith(`${abilityKey}#`) ||
    e.abilityKey === immunityKey(abilityKey) ||
    (isMarkKey(e.abilityKey) && e.source?.participantId === casterId);

/** Marks the effects a cast has just added as bound to it */
export function tagFreshEffects(
    before: BattleParticipant[],
    after: BattleParticipant[],
    tag: CastTag,
    abilityKey: string
): { participants: BattleParticipant[]; tagged: boolean } {
    const beforeById = new Map(before.map((p) => [p.basicInfo.id, p]));

    let tagged = false;

    const participants = after.map((p) => {
        const beforeP = beforeById.get(p.basicInfo.id);

        if (p === beforeP) return p;

        const known = beforeP?.battleData.activeEffects ?? [];

        const fresh = (e: ActiveEffect) =>
            !e.concentration &&
            !castTagOf(e) &&
            !known.includes(e) &&
            putByCast(e, abilityKey, tag.casterId);

        if (!p.battleData.activeEffects.some(fresh)) return p;

        tagged = true;

        return withActiveEffects(p, (list) =>
            list.map((e) => (fresh(e) ? { ...e, concentrationOf: tag } : e))
        );
    });

    return { participants: tagged ? participants : after, tagged };
}

function carriesCast(
    p: BattleParticipant,
    castId: string,
    round: number
): boolean {
    const carries = (bound: Bound) => castTagOf(bound)?.castId === castId;

    const { object, transform } = p.battleData;

    return (
        p.battleData.activeEffects.some(carries) ||
        (!!object &&
            p.combatStats.status !== CombatStatus.DEAD &&
            carries(object)) ||
        carries(transform) ||
        (p.spellcasting.grants ?? []).some(
            (g) =>
                carries(g) &&
                (g.expiresRound === undefined || round <= g.expiresRound)
        )
    );
}

/** An effect, object, form, grant or map zone of the cast is still there */
export const isCastCarried = (
    ps: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    castId: string,
    round: number
): boolean =>
    castsOnMap(map).has(castId) || ps.some((p) => carriesCast(p, castId, round));
