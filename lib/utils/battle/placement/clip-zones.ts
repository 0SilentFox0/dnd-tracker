import type { BattleMapConfig } from '@/types/battle-grid';

type Zones = NonNullable<BattleMapConfig['startZones']>;

/** Rectangles are cut to the grid and the ones with no cell left go; null when no zone survives. */
export function clipStartZones(
    zones: Zones | undefined,
    { cols, rows }: { cols: number; rows: number }
): Zones | null {
    if (!zones) return null;

    const clip = (rects: Zones['ally']) =>
        rects.flatMap((r) => {
            const w = Math.min(r.x + r.w, cols) - r.x;

            const h = Math.min(r.y + r.h, rows) - r.y;

            return r.x < cols && r.y < rows ? [{ ...r, w, h }] : [];
        });

    const out = { ally: clip(zones.ally), enemy: clip(zones.enemy) };

    return out.ally.length || out.enemy.length ? out : null;
}

/** The map with its zones clipped to its own size (zones dropped when none survive); a fresh object whenever the map has zones. */
export function withClippedZones(map: BattleMapConfig): BattleMapConfig {
    if (!map.startZones) return map;

    const { startZones, ...rest } = map;

    const clipped = clipStartZones(startZones, map);

    return clipped ? { ...rest, startZones: clipped } : rest;
}
