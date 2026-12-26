import { type PublicFields, publicFields } from './field-rules';

import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control-ownership';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle-grid';

/** Stands for a caster the party does not see; not empty, so that the zone still has somebody's */
export const UNSEEN_CASTER = 'unseen';

/** What a player is told of a zone that is not the party's own */
export const ZONE_FIELDS: PublicFields = publicFields<SpellZoneRuntime>({
    casterId: 'projected',
    casterSide: 'projected',
    centre: 'projected',
    offsets: 'projected',
    concentrationOf: 'projected',
    dc: 'hidden',
    spellId: 'public',
    spellName: 'public',
    side: 'public',
    dice: 'public',
    triggers: 'public',
    untilRound: 'public',
    castRound: 'public',
    move: 'public',
    steerDir: 'public',
    movedRound: 'public',
    onTurnEnd: 'public',
    onRound: 'public',
    onMove: 'public',
    barrier: 'public',
    blocksMissiles: 'public',
    blocksTeleport: 'public',
    blocksSpells: 'public',
    hidden: 'public',
    sustainable: 'public',
    consumeOnFire: 'public',
    suppress: 'public',
    gas: 'public',
    burnsOn: 'public',
    illusion: 'public',
    seenThroughBy: 'public',
    revealOnTrigger: 'public',
});

export interface ZoneAudience {
    hiddenIds: ReadonlySet<string>;
    participants: readonly BattleParticipant[];
    dmUserIds: DmIds;
}

/** Whose zones the party knows everything about, and whose it may know the author of */
function castersOf({ hiddenIds, participants, dmUserIds }: ZoneAudience) {
    const byId = new Map(participants.map((p) => [p.basicInfo.id, p]));

    return {
        byId,
        isParty: (id: string) => {
            const p = byId.get(id);

            return !!p && !controlledByDm(p, dmUserIds);
        },
        isUnseen: (id: string) => {
            const p = byId.get(id);

            return !p?.battleData.position || hiddenIds.has(id);
        },
    };
}

type Casters = ReturnType<typeof castersOf>;

function redactZone(
    zone: SpellZoneRuntime,
    { byId, isParty, isUnseen }: Casters
): SpellZoneRuntime {
    if (isParty(zone.casterId)) return zone;

    const unseen = isUnseen(zone.casterId);

    const { casterId, centre, offsets, concentrationOf } = zone;

    const casterSide = byId.get(casterId)?.basicInfo.side;

    const shown = Object.fromEntries(
        Object.entries(zone).filter(([key]) => ZONE_FIELDS.has(key))
    );

    return {
        ...shown,
        ...(unseen
            ? { casterId: UNSEEN_CASTER, ...(casterSide && { casterSide }) }
            : {
                  casterId,
                  ...(centre && { centre }),
                  ...(offsets && { offsets }),
                  ...(concentrationOf && { concentrationOf }),
              }),
    } as SpellZoneRuntime;
}

function redactCell(
    cell: TerrainCell,
    { isParty, isUnseen }: Casters
): TerrainCell {
    const by =
        cell.damage?.casterId ?? cell.damage?.concentrationOf?.casterId;

    if (!cell.damage || !by || isParty(by) || !isUnseen(by)) return cell;

    const { casterId: _by, concentrationOf: _anchor, ...damage } = cell.damage;

    return { ...cell, damage };
}

function mapRecord<T>(
    record: Record<string, T> | undefined,
    change: (value: T) => T
): Record<string, T> | undefined {
    if (!record) return record;

    let same = true;

    const out = Object.fromEntries(
        Object.entries(record).map(([key, value]) => {
            const next = change(value);

            if (next !== value) same = false;

            return [key, next];
        })
    );

    return same ? record : out;
}

/** The zones and their cells without what a creature the party does not see would tell by them */
export function withoutZoneSecrets(
    map: BattleMapConfig,
    audience: ZoneAudience
): BattleMapConfig {
    if (!map.spellZones && !map.terrain) return map;

    const casters = castersOf(audience);

    const spellZones = mapRecord(map.spellZones, (z) => redactZone(z, casters));

    const terrain = mapRecord(map.terrain, (c) => redactCell(c, casters));

    return spellZones === map.spellZones && terrain === map.terrain
        ? map
        : {
              ...map,
              ...(spellZones && { spellZones }),
              ...(terrain && { terrain }),
          };
}
