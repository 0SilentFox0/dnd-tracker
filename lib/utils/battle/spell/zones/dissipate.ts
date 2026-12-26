import { fireZoneTrigger } from './fire';
import { zonesAt } from './triggers';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import {
    cellDistance,
    cellKey,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { replaceTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import type { ZoneCtx } from '@/lib/utils/battle/spell/zones/fire';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

const BURN: ZoneTrigger = {
    effects: [{ kind: 'dealDamage', amount: '2d4', damageType: 'fire' }],
};

const cellsOfZone = (map: BattleMapConfig, zoneId: string): string[] =>
    Object.entries(map.terrain ?? {})
        .filter(([, c]) => c.zoneId === zoneId)
        .map(([k]) => k);

/** Drops the given cells from one zone; offsets go too, so a drifting zone does not regrow them. */
export function removeZoneCells(
    map: BattleMapConfig,
    zoneId: string,
    keys: ReadonlySet<string>
): BattleMapConfig {
    const zone = map.spellZones?.[zoneId];

    const terrain = Object.fromEntries(
        Object.entries(map.terrain ?? {}).filter(
            ([k, c]) => c.zoneId !== zoneId || !keys.has(k)
        )
    );

    const centre = zone?.centre;

    const trimmed =
        zone && centre && zone.offsets
            ? {
                  ...map,
                  spellZones: {
                      ...map.spellZones,
                      [zoneId]: {
                          ...zone,
                          offsets: zone.offsets.filter(
                              (o) =>
                                  !keys.has(
                                      cellKey({
                                          x: centre.x + o.x,
                                          y: centre.y + o.y,
                                      })
                                  )
                          ),
                      },
                  },
              }
            : map;

    return replaceTerrain(trimmed, terrain);
}

export function disperseGas(
    map: BattleMapConfig,
    centre: GridPoint,
    radiusCells: number
): { map: BattleMapConfig; cells: number } {
    const grid = gridOf(map);

    let next = map;

    let cells = 0;

    for (const [zoneId, zone] of Object.entries(map.spellZones ?? {})) {
        if (!zone.gas) continue;

        const hit = new Set(
            cellsOfZone(map, zoneId).filter(
                (k) => cellDistance(centre, parseCellKey(k), grid) <= radiusCells
            )
        );

        if (hit.size === 0) continue;

        cells += hit.size;
        next = removeZoneCells(next, zoneId, hit);
    }

    return { map: next, cells };
}

interface BurnInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    cells: ReadonlySet<string>;
    ctx: Omit<ZoneCtx, 'map'>;
}

export function burnZones({ map, participants, cells, ctx }: BurnInput): {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    messages: LogLine[];
} | null {
    let next = map;

    let ps = participants;

    const messages: LogLine[] = [];

    const grid = gridOf(map);

    for (const [zoneId, zone] of Object.entries(map.spellZones ?? {})) {
        if (!zone.burnsOn?.includes('fire')) continue;

        const hit = new Set(
            cellsOfZone(next, zoneId).filter((k) => cells.has(k))
        );

        if (hit.size === 0) continue;

        const burning = ps.filter(
            (p) =>
                isActive(p) &&
                zonesAt(next, p).has(zoneId) &&
                cellsOf(p, grid).some((c) => hit.has(cellKey(c)))
        );

        for (const p of burning) {
            const fired = fireZoneTrigger(
                ps,
                zoneId,
                BURN,
                'onEnter',
                p.basicInfo.id,
                { ...ctx, map: next },
                `${zoneId}:burn`
            );

            ps = fired.participants;
            messages.push(...fired.messages);
        }

        messages.push(
            textRef('battleLog.spellFx.zoneBurned', {
                spell: zone.spellName,
                cells: hit.size,
            })
        );
        next = removeZoneCells(next, zoneId, hit);
    }

    return next === map ? null : { map: next, participants: ps, messages };
}

/** A fire cast burns the zone cells it covers: the template, or the cells its targets stand on. */
export function burnByCast({
    map,
    participants,
    cells,
    targetIds,
    ctx,
}: Omit<BurnInput, 'cells'> & {
    cells: readonly string[] | undefined;
    targetIds: readonly string[];
}): ReturnType<typeof burnZones> {
    const grid = gridOf(map);

    const covered = new Set(cells);

    for (const p of participants)
        if (targetIds.includes(p.basicInfo.id))
            for (const c of cellsOf(p, grid)) covered.add(cellKey(c));

    return burnZones({ map, participants, cells: covered, ctx });
}
