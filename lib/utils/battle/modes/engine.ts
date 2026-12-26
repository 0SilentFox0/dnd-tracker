import { activeModeWithConfig } from './registry';
import type { ModeGuise, ModeMoveZone, ModeView } from './types';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { isBlindTarget } from '@/lib/utils/battle/vision/invisible';
import { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
import { isDimmed, litSees } from '@/lib/utils/battle/vision/lit-sees';
import { LIGHT_TEXTS } from '@/lib/utils/battle/vision/texts';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export { modeWalls } from './walls';

type MapArg = BattleMapConfig | null | undefined;

export function modeSees(
    map: MapArg,
    viewer: BattleParticipant,
    target: BattleParticipant,
    cellFeet: number,
    participants?: BattleParticipant[]
): boolean {
    const active = activeModeWithConfig(map);

    if (!active)
        return (
            !map ||
            !isDimmed(map) ||
            litSees(
                map,
                viewer,
                target,
                cellFeet,
                participants && sightEnvOf(map, participants, cellFeet)
            )
        );

    return (
        active.mode.engine.sees?.({
            config: active.config,
            map: active.map,
            viewer,
            target,
            cellFeet,
            participants,
        }) ?? true
    );
}

const NOBODY: ReadonlySet<string> = new Set();

export function modeUnseenIds(
    map: MapArg,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[],
    cellFeet: number
): ReadonlySet<string> {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.unseenIds?.({
            config: active.config,
            map: active.map,
            participants,
            userIds,
            cellFeet,
        }) ?? NOBODY
    );
}

/** Null for a map no mode hides cells of */
export function modeSeesCells(
    map: MapArg,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[],
    cellFeet: number
): ((cell: string) => boolean) | null {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.seesCells?.({
            config: active.config,
            map: active.map,
            participants,
            userIds,
            cellFeet,
        }) ?? null
    );
}

export function modeMapForPlayer(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    userIds: readonly (string | null)[]
): BattleMapConfig {
    const active = activeModeWithConfig(map);

    const config = active?.mode.engine.forPlayer?.({
        config: active.config,
        map: active.map,
        participants,
        userIds,
    });

    return active && config !== undefined
        ? active.mode.withConfig(map, config)
        : map;
}

export function modeGuise(
    map: MapArg,
    participants: BattleParticipant[],
    userId: string | null
): ModeGuise | null {
    if (userId === null) return null;

    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.guise?.({
            config: active.config,
            participants,
            userId,
        }) ?? null
    );
}

export function isHostile(
    map: MapArg,
    a: BattleParticipant,
    b: BattleParticipant
): boolean {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.areHostile?.({
            config: active.config,
            map: active.map,
            a,
            b,
        }) ?? a.basicInfo.side !== b.basicInfo.side
    );
}

export function modeAimHiddenText(
    map: MapArg,
    caster: BattleParticipant,
    cell: GridPoint
): LogLine | null {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.aimHiddenText?.({
            config: active.config,
            map: active.map,
            caster,
            cell,
        }) ?? null
    );
}

export function modeTargetHiddenText(
    map: MapArg,
    caster: BattleParticipant,
    targets: BattleParticipant[],
    cellFeet: number,
    participants?: BattleParticipant[]
): LogLine | null {
    const active = activeModeWithConfig(map);

    if (!active) {
        if (!map) return null;

        const env =
            participants && isDimmed(map)
                ? sightEnvOf(map, participants, cellFeet)
                : undefined;

        return targets.some(
            (t) =>
                t.basicInfo.side !== caster.basicInfo.side &&
                !isBlindTarget(caster, t, participants ?? targets) &&
                !litSees(map, caster, t, cellFeet, env)
        )
            ? textRef(LIGHT_TEXTS.targetOutOfSight)
            : null;
    }

    return (
        active.mode.engine.targetHiddenText?.({
            config: active.config,
            map: active.map,
            caster,
            targets,
            cellFeet,
            participants,
        }) ?? null
    );
}

export function modeMeleeBlockedText(
    map: MapArg,
    attacker: BattleParticipant,
    target: BattleParticipant
): LogLine | null {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.meleeBlockedText?.({
            config: active.config,
            map: active.map,
            attacker,
            target,
        }) ?? null
    );
}

export function modeEngages(
    map: MapArg,
    attacker: BattleParticipant,
    neighbour: BattleParticipant
): boolean {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.engages?.({
            config: active.config,
            map: active.map,
            attacker,
            neighbour,
        }) ?? isActive(neighbour)
    );
}

export function modeLineBlocked(map: MapArg, line: GridPoint[]): boolean {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.lineBlocked?.({
            config: active.config,
            map: active.map,
            line,
        }) ?? false
    );
}

export function modeSightedTargets(
    map: MapArg,
    ps: BattleParticipant[],
    caster: BattleParticipant,
    ids: string[],
    cellFeet: number
): string[] {
    if (!map) return ids;

    const byId = new Map(ps.map((p) => [p.basicInfo.id, p]));

    return ids.filter((id) => {
        const p = byId.get(id);

        return (
            !p ||
            p.basicInfo.side === caster.basicInfo.side ||
            modeSees(map, caster, p, cellFeet, ps)
        );
    });
}

export function modeMoveZone(
    map: MapArg,
    input: {
        seen: BattleParticipant[];
        mover: BattleParticipant;
        view: ModeView | null | undefined;
    }
): ModeMoveZone | null {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.moveZone?.({
            config: active.config,
            map: active.map,
            seen: input.seen,
            mover: input.mover,
            view: input.view ?? null,
        }) ?? null
    );
}

export function modeMovementLeft(
    map: MapArg,
    mover: BattleParticipant
): number | null {
    const active = activeModeWithConfig(map);

    return (
        active?.mode.engine.movementLeft?.({ config: active.config, mover }) ??
        null
    );
}
