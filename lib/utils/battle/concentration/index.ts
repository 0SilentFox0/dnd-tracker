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
