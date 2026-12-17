import { blockersFor, collides } from '@/lib/utils/terrain/buildings/collide';
import { buildingPolygon, polygonBounds } from '@/lib/utils/terrain/buildings/geometry';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

export function conflicts(scene: TerrainScene, masks: MaskSet): string[] {
    const all = scene.buildings ?? [];

    const base = blockersFor(scene, masks);

    const bounds = all.map((b) => polygonBounds(buildingPolygon(b)));

    const bad: string[] = [];

    all.forEach((b, i) => {
        const bb = bounds[i];

        const others = all.filter((_, j) => {
            const o = bounds[j];

            return j !== i && o.x0 < bb.x1 + 2 && o.x1 > bb.x0 - 2 && o.y0 < bb.y1 + 2 && o.y1 > bb.y0 - 2;
        });

        const roads = base.roads.filter((p) => {
            const m = p.w / 2 + 2;

            const xs = p.pts.map((q) => q[0]);

            const ys = p.pts.map((q) => q[1]);

            return Math.min(...xs) - m < bb.x1 && Math.max(...xs) + m > bb.x0 && Math.min(...ys) - m < bb.y1 && Math.max(...ys) + m > bb.y0;
        });

        if (collides(b, others, { ...base, roads })) bad.push(b.id);
    });

    return bad;
}

export function outOfBounds(scene: TerrainScene): string[] {
    return (scene.buildings ?? [])
        .filter((b) => {
            const bb = polygonBounds(buildingPolygon(b));

            return bb.x0 < 0 || bb.y0 < 0 || bb.x1 > scene.size.w || bb.y1 > scene.size.h;
        })
        .map((b) => b.id);
}
