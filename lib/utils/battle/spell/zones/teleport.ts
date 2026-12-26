import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { cellKey, footprint, gridOf } from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import { savesOf } from '@/lib/utils/battle/saves/access';
import { hasTag } from '@/lib/utils/battle/spell/zones/barrier';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface TeleportGate {
    rules: Ruleset;
    rng: Rng;
    round: number;
}

export interface TeleportVerdict {
    blocked: boolean;
    participants: BattleParticipant[];
    lines: LogLine[];
}

const zonesAt = (
    map: BattleMapConfig,
    mover: BattleParticipant,
    at: GridPoint | undefined
): Set<string> => {
    const grid = gridOf(map);

    return new Set(
        at
            ? footprint(at, footprintSizeOf(mover, grid), grid).flatMap((c) => {
                  const id = map.terrain?.[cellKey(c)]?.zoneId;

                  return id ? [id] : [];
              })
            : []
    );
};

/** A teleport is stopped by a `blocksTeleport` zone it enters or leaves; the zone's save, when set, lets the mover through on a success */
export function teleportBlocked(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    from: GridPoint | undefined,
    to: GridPoint | undefined,
    gate?: TeleportGate
): TeleportVerdict {
    const free: TeleportVerdict = { blocked: false, participants, lines: [] };

    if (!map?.spellZones) return free;

    const gated = Object.entries(map.spellZones).filter(
        ([, z]) => z.blocksTeleport
    );

    if (gated.length === 0) return free;

    const origin = zonesAt(map, mover, from);

    const target = zonesAt(map, mover, to);

    let ps = participants;

    const lines: LogLine[] = [];

    for (const [id, zone] of gated) {
        const gateway = zone.blocksTeleport;

        if (!gateway) continue;

        if (
            gateway.who &&
            !gateway.who.tags.some((t) => hasTag(mover, t, gate?.rules))
        )
            continue;

        const leaving = origin.has(id) && !target.has(id);

        const entering = target.has(id) && !origin.has(id);

        if (
            !(
                ((gateway.dir === 'in' || gateway.dir === 'both') &&
                    entering) ||
                ((gateway.dir === 'out' || gateway.dir === 'both') && leaving)
            )
        )
            continue;

        if (gateway.save && gate) {
            const res = savesOf(gate.rules).roll({
                target: mover,
                ability: gateway.save,
                dc: zone.dc,
                participants: ps,
                rules: gate.rules,
                rng: gate.rng,
                vsSpell: true,
                source: {
                    creatureType: ps.find(
                        (q) => q.basicInfo.id === zone.casterId
                    )?.abilities.creatureType,
                    conditions: [],
                },
                round: gate.round,
                map,
            });

            ps = applyRollUses(ps, res.uses, gate.round);

            if (res.success) continue;
        }

        lines.push(
            textRef('battleLog.spellFx.teleportWarded', {
                mover: mover.basicInfo.name,
                spell: zone.spellName,
            })
        );

        return { blocked: true, participants: ps, lines };
    }

    return { blocked: false, participants: ps, lines };
}
