import {
    activeModeWithConfig,
    allMapModes,
    MAP_MODE_REGISTRY,
    type MapModeKey,
} from './registry';
import type { ModeView } from './types';

import { sameJson } from '@/lib/utils/common/json';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

export type ModeDeltas = Partial<Pick<ClientBattleDelta['scene'], MapModeKey>>;

export const MODE_MAP_KEYS = Object.keys(
    MAP_MODE_REGISTRY
) as readonly MapModeKey[];

export const isModeMapKey = (key: string): key is MapModeKey =>
    (MODE_MAP_KEYS as readonly string[]).includes(key);

export function modeDeltas(
    before: BattleMapConfig,
    after: BattleMapConfig
): ModeDeltas | null {
    const patches: Record<string, unknown> = {};

    for (const mode of allMapModes()) {
        const b = mode.configOf(before);

        const a = mode.configOf(after);

        const change = mode.client.deltaOf
            ? mode.client.deltaOf(b, a)
            : sameJson(b, a)
              ? undefined
              : null;

        if (change === null) return null;

        if (change !== undefined) patches[mode.key] = change;
    }

    return patches as ModeDeltas;
}

export function mergeModeDeltas(
    map: BattleMapConfig,
    scene: ModeDeltas
): BattleMapConfig | 'refetch' {
    const patches: Record<string, object | undefined> = scene;

    let merged = map;

    for (const mode of allMapModes()) {
        const patch = patches[mode.key];

        if (patch === undefined) continue;

        const config = mode.configOf(merged);

        if (config === null) return 'refetch';

        const next = mode.client.mergeDelta
            ? mode.client.mergeDelta(config, patch)
            : { ...(config as object), ...patch };

        merged = mode.withConfig(merged, next);
    }

    return merged;
}

export function modeLogVisible(
    map: BattleMapConfig | null | undefined,
    view: ModeView | null | undefined,
    e: BattleAction
): boolean {
    return activeModeWithConfig(map)?.mode.client.logVisible?.(view, e) ?? true;
}

export function modeFxVisible(
    map: BattleMapConfig | null | undefined,
    view: ModeView | null | undefined,
    e: BattleAction
): boolean {
    return activeModeWithConfig(map)?.mode.client.fxVisible?.(view, e) ?? true;
}
