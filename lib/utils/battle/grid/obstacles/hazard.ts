import { textRef } from '@/lib/i18n/translate/text-ref';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import {
    cellKey,
    footprint,
    footprintDistance,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { reachable } from '@/lib/utils/battle/grid/movement/path';
import { MOVE_EPS } from '@/lib/utils/battle/grid/movement/path-square';
import { cellsOf, footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import { isOffMap } from '@/lib/utils/battle/participant/presence/off-map';
import { dealsNoDamage } from '@/lib/utils/battle/participant/state';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { participantImmuneToSpell } from '@/lib/utils/battle/spell/spell-immunity';
import { diceAverage, rollDice } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    TerrainCell,
} from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

const strength = (c: TerrainCell) =>
    c.damage?.dice ? diceAverage(c.damage.dice) : (c.damage?.amount ?? 0);

export interface HazardLiveness {
    participants: BattleParticipant[];
    rules: Ruleset;
}

function damagingHazards(
    map: Pick<BattleMapConfig, 'terrain'>,
    live?: HazardLiveness
): Map<string, TerrainCell> {
    const anchorLive =
        live && ruleSystemOf(live.rules).magic.sustain.anchorLive;

    return new Map(
        Object.entries(map.terrain ?? {}).filter(
            ([, c]) =>
                c.kind === 'hazard' &&
                c.damage &&
                (!anchorLive ||
                    !c.damage.concentrationOf ||
                    anchorLive(live.participants, c.damage.concentrationOf))
        )
    );
}

function strongest(cells: (TerrainCell | undefined)[]): TerrainCell | null {
    return cells.reduce<TerrainCell | null>(
        (best, c) => (c && (!best || strength(c) > strength(best)) ? c : best),
        null
    );
}

export function hazardUnder(
    map: BattleMapConfig,
    p: BattleParticipant,
    at?: GridPoint,
    live?: HazardLiveness
): TerrainCell | null {
    const anchor = at ?? p.battleData.position;

    if (!anchor || isOffMap(p)) return null;

    const hazards = damagingHazards(map, live);

    const grid = gridOf(map);

    return strongest(
        footprint(anchor, footprintSizeOf(p, grid), grid).map((c) =>
            hazards.get(cellKey(c))
        )
    );
}

export function hazardOnMove(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    to: GridPoint,
    cost: number,
    rules: Ruleset
): TerrainCell | null {
    if (isOffMap(mover)) return null;

    const hazards = damagingHazards(map, { participants, rules });

    const grid = gridOf(map);

    const start = new Set(cellsOf(mover, grid).map(cellKey));

    const entered = strongest(
        footprint(to, footprintSizeOf(mover, grid), grid).map((c) =>
            start.has(cellKey(c)) ? undefined : hazards.get(cellKey(c))
        )
    );

    if (entered) return entered;

    const avoid = new Set([...hazards.keys()].filter((k) => !start.has(k)));

    if (
        avoid.size === 0 ||
        (reachable(map, participants, mover, cost, { avoid, rules }).get(
            cellKey(to)
        ) ?? Infinity) <=
            cost + MOVE_EPS
    )
        return null;

    const origin = cellsOf(mover, grid);

    return strongest(
        [...avoid]
            .filter(
                (k) =>
                    footprintDistance(origin, [parseCellKey(k)], grid) <= cost
            )
            .map((k) => hazards.get(k))
    );
}

export const hazardLabel = (label?: string | null): LogLine =>
    label || textRef('battleLog.hazard.defaultLabel');

export function hazardHit(
    p: BattleParticipant,
    cell: TerrainCell,
    round: number,
    participants: BattleParticipant[],
    rng: Rng,
    rules: Ruleset,
    map: BattleMapConfig | null | undefined
): {
    participant: BattleParticipant;
    participants: BattleParticipant[];
    message: LogLine;
    damage: number;
    consequences: LogLine[];
    events: AbilityEvent[];
} | null {
    const hazard = cell.damage;

    if (!hazard || p.battleData.hazardHitRound === round) return null;

    if (
        !ruleSystemOf(rules).magic.sustain.anchorLive(
            participants,
            hazard.concentrationOf
        )
    )
        return null;

    if (
        hazard.spellId &&
        participantImmuneToSpell(p, hazard.spellId, participants)
    )
        return null;

    const owner = hazard.casterId
        ? participants.find((q) => q.basicInfo.id === hazard.casterId)
        : undefined;

    if (owner && dealsNoDamage(owner)) {
        return {
            participant: {
                ...p,
                battleData: { ...p.battleData, hazardHitRound: round },
            },
            participants,
            message: textRef('battleLog.hazard.harmless', {
                name: p.basicInfo.name,
                label: hazardLabel(cell.label),
            }),
            damage: 0,
            consequences: [],
            events: [],
        };
    }

    const raw = hazard.dice ? rollDice(hazard.dice, rng) : (hazard.amount ?? 0);

    const resisted = applyResistance(p, raw, hazard.type, {
        participants,
        fromSpell: !!hazard.spellId,
        rules,
        rng,
    });

    const damage = mitigateBySystem({
        target: p,
        amount: resisted.finalDamage,
        damageType: hazard.type,
        source: 'hazard',
        attacker: owner,
        rules,
        rng,
    }).amount;

    const hurt = applyRawDamage(
        resisted.perTurnSpent ? markPerTurnSpent(p) : p,
        damage
    );

    const c = applyDamageConsequences({
        before: p,
        after: hurt,
        amount: damage,
        damageType: hazard.type,
        rules,
        rng,
        participants,
        round,
        map,
        crit: undefined,
    });

    return {
        participant: {
            ...c.participant,
            battleData: { ...c.participant.battleData, hazardHitRound: round },
        },
        participants: c.participants,
        message: textRef('battleLog.hazard.hit', {
            name: p.basicInfo.name,
            damage,
            type: hazard.type,
            label: hazardLabel(cell.label),
        }),
        damage,
        consequences: c.messages,
        events: damageEvents(
            { before: p, after: hurt },
            {
                actorId: hazard.casterId ?? null,
                damageType: hazard.type,
            }
        ),
    };
}
