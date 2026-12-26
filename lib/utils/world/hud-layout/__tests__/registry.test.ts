import { describe, expect, it } from 'vitest';

import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import { rectsOverlap } from '@/lib/utils/common/hud-layout/rect';
import { WORLD_PRESETS, worldHud } from '@/lib/utils/world/hud-layout';
import type {
    WorldBlockId,
    WorldBlocks,
} from '@/types/campaign/world-interface';

const VIEWERS = ['dm', 'player'] as const;

const box = (w: number, h: number) => ({ w, h });

const AREAS = [
    box(800, 719),
    box(952, 560),
    box(952, 719),
    box(1142, 591),
    box(1294, 590),
    box(1216, 851),
    box(1368, 851),
    box(1696, 900),
    box(1848, 900),
    box(2488, 1300),
];

const LAYOUTS: [string, WorldBlocks][] = [
    ['standard', worldHud.defaults],
    ['moreMap', WORLD_PRESETS.moreMap],
];

const REQUIRED = ['view', 'tools', 'crumbs'] as const;

/** Small LCG: the same layouts on every run */
function randomOf(seed: number) {
    let s = seed;

    return (n: number) => {
        s = (s * 1103515245 + 12345) % 2147483648;

        return Math.floor((s / 2147483648) * n);
    };
}

describe('the blocks of the world map', () => {
    it.each(LAYOUTS)('%s is a valid layout', (_, blocks) => {
        expect(worldHud.layoutIssues(blocks)).toEqual([]);
    });

    it.each([
        box(952, 719),
        box(1294, 590),
        box(1368, 851),
        box(1848, 900),
    ])('nothing folds on $w x $h', (area) => {
        for (const viewer of VIEWERS)
            for (const [, blocks] of LAYOUTS)
                expect(
                    worldHud.resolveHud(blocks, viewer, area)?.folded
                ).toEqual([]);
    });

    it('only the work panel of the DM folds beside an open rail', () => {
        const area = box(800, 719);

        expect(
            worldHud.resolveHud(worldHud.defaults, 'dm', area)?.folded
        ).toEqual(['work']);
        expect(
            worldHud.resolveHud(worldHud.defaults, 'player', area)?.folded
        ).toEqual([]);
    });

    it.each([
        ['standard', worldHud.defaults, 51, 57],
        ['moreMap', WORLD_PRESETS.moreMap, 70, 75],
    ] as const)('%s leaves the map open', (_, blocks, dm, player) => {
        const area = box(1368, 851);

        expect(worldHud.resolveHud(blocks, 'dm', area)?.openShare).toBe(dm);
        expect(worldHud.resolveHud(blocks, 'player', area)?.openShare).toBe(
            player
        );
    });

    it('the required blocks always find a place', () => {
        const forms = (id: (typeof REQUIRED)[number]) => {
            const { zones, default: d } = WORLD_HUD.blocks[id];

            const sizes =
                id === 'crumbs' ? [d] : [d, { ...d, w: d.h, h: d.w }];

            return zones.flatMap((z) => sizes.map((s) => ({ ...s, z })));
        };

        const lost: unknown[] = [];

        for (const view of forms('view'))
            for (const tools of forms('tools'))
                for (const crumbs of forms('crumbs'))
                    for (const area of AREAS)
                        if (
                            !worldHud.resolveHud(
                                { view, tools, crumbs },
                                'dm',
                                area
                            )
                        )
                            lost.push({ view, tools, crumbs, area });

        expect(lost).toEqual([]);
    });

    it('500 random layouts never overlap', () => {
        const roll = randomOf(7);

        for (let n = 0; n < 500; n++) {
            const blocks = Object.fromEntries(
                WORLD_HUD.priority.map((id: WorldBlockId) => {
                    const { zones, min, max } = WORLD_HUD.blocks[id];

                    return [
                        id,
                        {
                            z: zones[roll(zones.length)],
                            w: min.w + roll(max.w - min.w + 1),
                            h: min.h + roll(max.h - min.h + 1),
                        },
                    ];
                })
            ) as WorldBlocks;

            const area = AREAS[roll(AREAS.length)] ?? AREAS[0];

            for (const viewer of VIEWERS) {
                const cells = Object.values(
                    worldHud.resolveHud(blocks, viewer, area)?.placed ?? {}
                ).map((p) => p.cells);

                const hit = cells.some((a, i) =>
                    cells.slice(i + 1).some((b) => rectsOverlap(a, b))
                );

                expect(hit).toBe(false);
            }
        }
    });
});
