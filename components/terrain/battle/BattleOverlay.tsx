'use client';

import { useTranslations } from 'next-intl';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import { hexPolygon } from '@/lib/utils/battle/grid/hex';
import { mapSize, UNIT } from '@/lib/utils/battle/grid/layout';
import { battleCoverage } from '@/lib/utils/terrain/battle-coverage';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import type { GridKind, TerrainCell } from '@/types/battle-grid';
import type { TerrainScene } from '@/types/terrain';

export type MechanicKind = 'blocked' | 'sight' | 'difficult' | 'obscured' | 'hazard';

export function mechanicsOf(
    scene: TerrainScene,
    masks: MaskSet,
    grid: GridKind
): Map<string, MechanicKind[]> {
    const { battle } = scene;

    const out = new Map<string, MechanicKind[]>();

    if (!battle) return out;

    const derived = deriveTerrainMechanics({
        scene,
        coverage: battleCoverage(masks, scene.materials.length, {
            cols: battle.cols,
            rows: battle.rows,
            gridType: grid,
        }),
        grid,
    });

    const add = (key: string, kind: MechanicKind) => out.set(key, [...(out.get(key) ?? []), kind]);

    for (const k of derived.blocked) add(k, 'blocked');

    for (const k of derived.sightBlocked) add(k, 'sight');

    for (const [k, cell] of Object.entries(derived.terrain) as [string, TerrainCell][]) {
        if (cell.damage) add(k, 'hazard');

        if (cell.difficult || cell.kind === 'difficult') add(k, 'difficult');

        if (cell.obscured) add(k, 'obscured');
    }

    return out;
}

const FILL: Record<MechanicKind, string> = {
    blocked: 'rgba(220,60,60,.65)',
    sight: 'rgba(60,60,60,.55)',
    difficult: 'rgba(230,170,50,.6)',
    obscured: 'rgba(120,140,200,.55)',
    hazard: 'rgba(255,90,20,.7)',
};

const ORDER: MechanicKind[] = ['blocked', 'hazard', 'difficult', 'obscured', 'sight'];

export function MechanicsLegend() {
    const t = useTranslations('terrain.battle.mechanics');

    return (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-hud-muted">
            {ORDER.map((k) => (
                <li key={k} className="flex items-center gap-1">
                    <span className="inline-block size-2 rounded-sm" style={{ background: FILL[k] }} />
                    {t(k)}
                </li>
            ))}
        </ul>
    );
}

interface BattleOverlayProps {
    scene: TerrainScene;
    masks: MaskSet;
    grid: GridKind;
    showGrid: boolean;
    showMechanics: boolean;
}

export function BattleOverlay({ scene, masks, grid, showGrid, showMechanics }: BattleOverlayProps) {
    const { battle } = scene;

    if (!battle || (!showGrid && !showMechanics)) return null;

    const { cols, rows } = battle;

    const { width, height } = mapSize({ cols, rows }, grid);

    const marks = showMechanics ? mechanicsOf(scene, masks, grid) : new Map<string, MechanicKind[]>();

    const cells: { key: string; kind?: MechanicKind; points?: string; x: number; y: number }[] = [];

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
            const key = cellKey({ x, y });

            const kinds = marks.get(key);

            const kind = ORDER.find((k) => kinds?.includes(k));

            if (!kind && !showGrid) continue;

            cells.push({ key, kind, x: x * UNIT, y: y * UNIT, points: grid === 'hex' ? hexPolygon({ x, y }) : undefined });
        }

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="size-full"
        >
            {cells.map((c) => {
                const common = {
                    'data-cell': c.key,
                    'data-kind': c.kind,
                    fill: c.kind ? FILL[c.kind] : 'none',
                    stroke: showGrid ? 'rgba(255,255,255,.28)' : 'none',
                    strokeWidth: 1,
                    vectorEffect: 'non-scaling-stroke' as const,
                };

                return c.points ? (
                    <polygon key={c.key} points={c.points} {...common} />
                ) : (
                    <rect key={c.key} x={c.x} y={c.y} width={UNIT} height={UNIT} {...common} />
                );
            })}
        </svg>
    );
}
