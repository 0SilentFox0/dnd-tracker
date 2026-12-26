// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { stampDef } from '@/lib/constants/map-art/stamps';
import { cellAtUnitPoint, UNIT } from '@/lib/utils/battle/grid/layout';
import { generateOpenMap } from '@/lib/utils/battle/map-art/generate/generate';
import { GEN_DEFAULTS } from '@/lib/utils/battle/map-art/generate/types';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';
import { stampBox, stampCorners } from '@/lib/utils/battle/map-art/stamps/geometry';
import { containSize, orderedStamps } from '@/lib/utils/canvas/map-art/paint-stamps';
import { drawnStamps } from '@/lib/utils/canvas/terrain/__tests__/drawn-stamps';
import { fromMapArtScene, mendTurns } from '@/lib/utils/terrain/convert/from-map-art';
import type { MapArtScene, MapArtStamp } from '@/types/maps/battle-map';
import type { TerrainScene } from '@/types/maps/terrain';

const PX = 16 / UNIT;

const MAP = { cols: 12, rows: 10, grid: 'square' as const };

const sizeOf = (file: string) => (file.startsWith('/assets/terrain/') ? { width: 256, height: 115 } : { width: 128, height: 128 });

const stamp = (over: Partial<MapArtStamp>): MapArtStamp => ({ id: 's', asset: 'altar', x: 550, y: 450, rot: 0, scale: 1, flip: false, z: 0, ...over });

const sceneOf = (stamps: MapArtStamp[], over: Partial<MapArtScene> = {}): MapArtScene => ({ ...emptyScene(), ...over, stamps });

/** What the art editor draws, in px of the terrain scene and in its order. */
function artBoxes({ stamps }: MapArtScene) {
    return (['decal', 'object', 'canopy'] as const)
        .flatMap((layer) => orderedStamps(stamps, layer))
        .map(({ s, def }) => {
            const box = stampBox(s, def);

            const size = def.contain ? containSize(box, sizeOf(def.file)) : box;

            return { corners: stampCorners({ ...box, ...size }).map(([x, y]) => ({ x: x * PX, y: y * PX })), flip: s.flip };
        });
}

function expectSamePlaces(scene: TerrainScene, art: MapArtScene) {
    const drawn = drawnStamps(scene, sizeOf);

    const wanted = artBoxes(art);

    expect(drawn).toHaveLength(wanted.length);

    wanted.forEach(({ corners, flip }, i) => {
        expect(drawn[i].flip).toBe(flip);
        corners.forEach((c, k) => {
            expect(drawn[i].corners[k].x).toBeCloseTo(c.x, 2);
            expect(drawn[i].corners[k].y).toBeCloseTo(c.y, 2);
        });
    });
}

describe('the objects of map art on a terrain map', () => {
    const turns = [0, 45, 90, 180, 270];

    it.each(turns.flatMap((rot) => [[rot, false], [rot, true]] as const))('turned by %s, flip %s: stay where they were', (rot, flip) => {
        const art = sceneOf([
            stamp({ id: 'a', rot, flip }),
            stamp({ id: 'long', asset: 'table-long', x: 200, y: 300, rot, flip, scale: 1.5 }),
            stamp({ id: 'wide', asset: 'terrain:mountain-range/00', x: 700, y: 600, rot, flip, scale: 0.7 }),
        ]);

        expectSamePlaces(fromMapArtScene(art, MAP).scene, art);
    });

    it('at the border none looks out of the map', () => {
        const art = sceneOf(turns.flatMap((rot, i) => [
            stamp({ id: `t${i}`, rot, x: i * 200 + 50, y: 50 }),
            stamp({ id: `b${i}`, rot: rot === 45 ? 0 : rot, x: i * 200 + 50, y: 950 }),
        ]).filter((s) => s.rot !== 45));

        const { scene } = fromMapArtScene(art, MAP);

        for (const { corners } of drawnStamps(scene, sizeOf))
            for (const { x, y } of corners) {
                expect(x).toBeGreaterThanOrEqual(-0.01);
                expect(y).toBeGreaterThanOrEqual(-0.01);
                expect(x).toBeLessThanOrEqual(scene.size.w + 0.01);
                expect(y).toBeLessThanOrEqual(scene.size.h + 0.01);
            }

        expectSamePlaces(scene, art);
    });

    it('a whole generated map: every object stands over the cell it blocks', () => {
        const dims = { cols: 24, rows: 18 };

        const art = generateOpenMap({ ...GEN_DEFAULTS, seed: 7, density: 'dense' }, { ...dims, gridType: 'square' });

        const { scene } = fromMapArtScene(art, { ...dims, grid: 'square' });

        expect(new Set(art.stamps.map((s) => s.rot)).size).toBe(4);
        expect(art.stamps.some((s) => s.flip)).toBe(true);
        expectSamePlaces(scene, art);

        const blocking = art.stamps.filter((s) => stampDef(s.asset)?.blocks);

        expect(blocking.length).toBeGreaterThan(10);

        for (const s of blocking) {
            const home = cellAtUnitPoint(s);

            expect(scene.battle?.cellOverrides).toHaveProperty(`${home.x}:${home.y}`);
        }
    });

    it('lie over each other as in the art: carpets, what stands on them, crowns; the later over the earlier', () => {
        const art = sceneOf(
            [
                stamp({ id: 'crown', asset: 'terrain:tree/00', y: 300 }),
                stamp({ id: 'table', asset: 'table-long', y: 460, z: 1 }),
                stamp({ id: 'on the table', asset: 'altar', y: 440, z: 2, flip: true }),
                stamp({ id: 'ground', asset: 'terrain:crater/00', y: 470 }),
            ],
            { blocked: { '5:4': 'boulder' } }
        );

        const { scene } = fromMapArtScene(art, MAP);

        expect(scene.stamps.map((s) => s.t)).toEqual([
            'legacy:boulder',
            'legacy:terrain:crater/00',
            'legacy:table-long',
            'legacy:altar',
            'legacy:terrain:tree/00',
        ]);

        const middles = drawnStamps(scene, sizeOf).map((d) => Math.round(d.middle.y / PX));

        expect(middles).toEqual([450, 470, 460, 440, 300]);
    });
});

describe('mendTurns', () => {
    const art = sceneOf([stamp({ rot: 90 }), stamp({ id: 'b', rot: 0, x: 150 })]);

    const { scene } = fromMapArtScene(art, MAP);

    it('a map converted when turns were kept in degrees gets its objects back in place', () => {
        const old = { ...scene, stamps: scene.stamps.map((s) => ({ ...s, r: (s.r * 180) / Math.PI })) };

        const mended = mendTurns(old);

        expect(mended).not.toBe(old);
        expectSamePlaces(mended, art);
    });

    it('leaves a sound map and the stamps of the painter alone', () => {
        expect(mendTurns(scene)).toBe(scene);

        const own = { ...scene, stamps: [{ t: 'boulder', v: 0, x: 5, y: 5, s: 1, r: 90 }] };

        expect(mendTurns(own)).toBe(own);
    });
});
