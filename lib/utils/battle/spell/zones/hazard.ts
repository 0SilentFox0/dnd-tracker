import { createHmac } from 'node:crypto';

import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { applyTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { zoneFlagsOf } from '@/lib/utils/battle/spell/zones/flags';
import { upcastTrigger } from '@/lib/utils/battle/spell/zones/upcast';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
    TerrainCell,
    TerrainDamage,
} from '@/types/battle/grid';

interface ZoneHazardInput {
    map: BattleMapConfig | null | undefined;
    spell: CastableSpell;
    cells: string[] | undefined;
    round: number;
    spellDamage?: TerrainDamage;
    concentrationOf?: TerrainDamage['concentrationOf'];
    casterId?: string;
    caster?: BattleParticipant;
    dc?: number;
    dice?: string;
    centre?: GridPoint;
    castKey?: string;
    castLevel?: number;
}

const outranked = (
    old: TerrainCell | undefined,
    light: TerrainCell['light'],
    tier: number
): boolean =>
    ((old?.light === 'bright' && light === 'darkness') ||
        (old?.light === 'darkness' && light === 'bright')) &&
    (old.lightTier ?? 0) > tier;

export const withZone = (
    map: BattleMapConfig,
    id: string,
    zone: SpellZoneRuntime
): BattleMapConfig => ({
    ...map,
    spellZones: { ...map.spellZones, [id]: zone },
});

const hasExtendedFields = (zone: SpellZone): boolean =>
    !!(
        zone.onTurnEnd ||
        zone.onRound ||
        zone.onMove ||
        zone.move ||
        zone.barrier ||
        zone.blocksMissiles ||
        zone.blocksTeleport ||
        zone.blocksSpells ||
        Object.keys(zoneFlagsOf(zone)).length > 0
    );

export const zoneHasRuntime = (zone: SpellZone): boolean =>
    !!(zone.onEnter || zone.onTurnStart || zone.onExit) ||
    hasExtendedFields(zone);

interface RegisterZoneInput {
    zone: SpellZone;
    casterId: string;
    spell: CastableSpell;
    dc?: number;
    dice?: string;
    centre?: GridPoint;
    cells: string[];
    round: number;
    untilRound?: number;
    concentrationOf?: TerrainDamage['concentrationOf'];
    castLevel?: number;
}

export function registerZone({
    zone,
    casterId,
    spell,
    dc,
    dice,
    centre,
    cells,
    round,
    untilRound,
    concentrationOf,
    castLevel,
}: RegisterZoneInput): SpellZoneRuntime {
    const steps = Math.max(0, (castLevel ?? spell.level) - spell.level);

    const up = <T extends NonNullable<SpellZone['onEnter']>>(t: T) =>
        upcastTrigger(t, steps);

    return {
        casterId,
        spellId: spell.id,
        spellName: spell.name,
        dc,
        side: zone.side ?? 'enemies',
        ...(dice && { dice }),
        ...(centre && { centre }),
        triggers: {
            ...(zone.onEnter && { onEnter: up(zone.onEnter) }),
            ...(zone.onTurnStart && { onTurnStart: up(zone.onTurnStart) }),
            ...(zone.onExit && { onExit: up(zone.onExit) }),
        },
        ...(untilRound !== undefined && { untilRound }),
        ...(concentrationOf && { concentrationOf }),
        ...(centre &&
            hasExtendedFields(zone) && {
                offsets: cells.map((k) => {
                    const c = parseCellKey(k);

                    return { x: c.x - centre.x, y: c.y - centre.y };
                }),
                castRound: round,
            }),
        ...(zone.move && { move: zone.move }),
        ...(zone.onTurnEnd && { onTurnEnd: up(zone.onTurnEnd) }),
        ...(zone.onRound && {
            onRound: zone.onRound.map((t) => upcastTrigger(t, steps) ?? t),
        }),
        ...(zone.onMove && { onMove: up(zone.onMove) }),
        ...(zone.barrier && { barrier: zone.barrier }),
        ...(zone.blocksMissiles && { blocksMissiles: zone.blocksMissiles }),
        ...(zone.blocksTeleport && { blocksTeleport: zone.blocksTeleport }),
        ...(zone.blocksSpells && { blocksSpells: zone.blocksSpells }),
        ...zoneFlagsOf(zone),
    };
}

/** The same key for the same cast, from which nobody without the secret of the server tells the caster */
const opaqueKey = (base: string) =>
    `z${createHmac('sha256', process.env.PUSHER_SECRET ?? '')
        .update(`zone:${base}`)
        .digest('hex')
        .slice(0, 20)}`;

export const zoneIdOf = (
    casterId: string | undefined,
    spell: CastableSpell,
    round: number,
    castKey?: string
) => {
    const base = castKey ?? `${casterId ?? 'dm'}:${spell.id}`;

    return `${casterId && base.includes(casterId) ? opaqueKey(base) : base}@${round}`;
};

export function spellZoneHazard({
    map,
    spell,
    cells,
    round,
    spellDamage,
    concentrationOf,
    casterId,
    caster,
    dc,
    dice,
    centre,
    castKey,
    castLevel,
}: ZoneHazardInput): BattleMapConfig | null {
    const { targeting } = spell.definition;

    const resolved =
        targeting.kind === 'template'
            ? resolveTargeting(targeting, caster)
            : undefined;

    const zone = resolved?.kind === 'template' ? resolved.zone : undefined;

    if (!zone || !map) return null;

    const lightTier = castLevel ?? spell.level;

    const zoneCells = cells?.filter(
        (k) =>
            !(
                map.terrain?.[k]?.kind === 'hazard' &&
                map.terrain[k].untilRound === undefined
            ) && !outranked(map.terrain?.[k], zone.light, lightTier)
    );

    if (!zoneCells?.length) return null;

    const untilRound =
        zone.rounds === undefined ? undefined : round + zone.rounds - 1;

    const zoneId = zoneIdOf(casterId, spell, round, castKey);

    const hasTriggers = !!(zone.onEnter || zone.onTurnStart || zone.onExit);

    const registers = !!casterId && (zoneHasRuntime(zone) || !!concentrationOf);

    const painted = applyTerrain(map, zoneCells, {
        kind: 'hazard',
        label: zone.label ?? spell.name,
        ...(untilRound !== undefined && { untilRound }),
        ...((registers || !spellDamage) && { zoneId }),
        // without a record of the zone the cell itself says whose it is
        ...(!registers && !spellDamage && casterId && { casterId }),
        ...(zone.terrain?.includes('difficult') && {
            difficult: true as const,
        }),
        ...(zone.terrain?.includes('obscured') && { obscured: true as const }),
        ...(zone.light && { light: zone.light, lightTier }),
        ...(zone.terrain?.includes('blocksSight') && {
            blocksSight: true as const,
        }),
        ...(spellDamage &&
            !hasTriggers && {
                damage: {
                    ...spellDamage,
                    spellId: spell.id,
                    ...(casterId && { casterId }),
                    ...(concentrationOf && { concentrationOf }),
                },
            }),
    });

    if (!registers || !casterId) return painted;

    return withZone(
        painted,
        zoneId,
        registerZone({
            zone,
            casterId,
            spell,
            dc,
            dice,
            centre,
            cells: zoneCells,
            round,
            untilRound,
            concentrationOf,
            castLevel,
        })
    );
}
