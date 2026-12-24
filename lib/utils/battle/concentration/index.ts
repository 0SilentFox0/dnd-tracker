import { CombatStatus } from '@/lib/constants/battle';
import { withActiveEffects } from '@/lib/utils/abilities/engine/core/participants';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export type ConcentrationTag = NonNullable<ActiveEffect['concentrationOf']>;

export function castIdFor(
    casterId: string,
    spellId: string,
    round: number,
    seq: number
): string {
    return `${casterId}:${spellId}@${round}#${seq}`;
}

function castIdTaken(
    ps: BattleParticipant[],
    map: BattleMapConfig | null | undefined,
    castId: string
): boolean {
    const zonePrefix = `${castId}@`;

    const sensorPrefix = `${castId}#sensor`;

    return (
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
                        e.concentrationOf?.castId === castId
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

    const add = (tag?: ConcentrationTag) => tag && ids.add(tag.castId);

    for (const z of Object.values(map?.spellZones ?? {}))
        add(z.concentrationOf);

    for (const c of Object.values(map?.terrain ?? {}))
        add(c.damage?.concentrationOf);

    for (const s of Object.values(map?.sensors ?? {})) add(s.concentrationOf);

    return ids;
}

/** Marks the effects a cast has just added as bound to it */
export function tagFreshEffects(
    before: BattleParticipant[],
    after: BattleParticipant[],
    tag: ConcentrationTag,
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
            !e.concentrationOf &&
            !known.includes(e) &&
            e.abilityKey?.startsWith(`${abilityKey}#`);

        if (!p.battleData.activeEffects.some(fresh)) return p;

        tagged = true;

        return withActiveEffects(p, (list) =>
            list.map((e) => (fresh(e) ? { ...e, concentrationOf: tag } : e))
        );
    });

    return { participants, tagged };
}

function carriesCast(
    p: BattleParticipant,
    castId: string,
    round: number
): boolean {
    const is = (tag?: ConcentrationTag) => tag?.castId === castId;

    const { object, transform } = p.battleData;

    return (
        p.battleData.activeEffects.some((e) => is(e.concentrationOf)) ||
        (!!object &&
            p.combatStats.status !== CombatStatus.DEAD &&
            is(object.concentrationOf)) ||
        is(transform?.concentrationOf) ||
        (p.spellcasting.grants ?? []).some(
            (g) =>
                is(g.concentrationOf) &&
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
