import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { createBiomeSampler } from '@/lib/utils/terrain/world/stamp-grade';
import type { TerrainScene } from '@/types/terrain';

export interface GroundSampler {
    tint(x: number, y: number): [number, number, number] | undefined;
    snow(x: number, y: number): number;
    desert(x: number, y: number): number;
    reset(): void;
    /** Another number means other answers. */
    readonly version: number;
}

export function createGroundSampler(
    getScene: () => TerrainScene | null,
    getMasks: () => MaskSet | null
): GroundSampler {
    let sample: ReturnType<typeof createBiomeSampler> | null = null;

    let resets = 0;

    const at = (x: number, y: number) => {
        const scene = getScene();

        const masks = getMasks();

        if (!scene || !masks) return null;

        sample ??= createBiomeSampler(masks);

        return sample((x / scene.size.w) * masks.w, (y / scene.size.h) * masks.h);
    };

    return {
        tint: (x, y) => {
            const s = at(x, y);

            return s ? ([...s.tint] as [number, number, number]) : undefined;
        },
        snow: (x, y) => at(x, y)?.weights.snow ?? 0,
        desert: (x, y) => {
            const scene = getScene();

            if (!scene) return 0;

            const r = scene.size.w * 0.03;

            let best = 0;

            for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
                const w = at(x + dx, y + dy)?.weights.desert ?? 0;

                if (w > best) best = w;
            }

            return best;
        },
        reset: () => {
            sample = null;
            resets++;
        },
        get version() {
            return getMasks() ? resets : -1;
        },
    };
}
