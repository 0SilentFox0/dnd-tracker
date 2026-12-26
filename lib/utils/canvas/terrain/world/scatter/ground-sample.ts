import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { biomeFields, createBiomeSampler } from '@/lib/utils/terrain/world/stamps/stamp-grade';
import type { GroundUpdate } from '@/lib/workers/terrain-jobs';
import type { TerrainScene } from '@/types/maps/terrain';

export interface GroundSampler {
    tint(x: number, y: number): [number, number, number] | undefined;
    snow(x: number, y: number): number;
    desert(x: number, y: number): number;
    /** The worker was asked for the first fields: until they come there is nothing to sample. */
    expect(): void;
    /** Fields blurred in the worker; those of an outdated answer are kept for the next one, which tells only what changed. */
    take(update: GroundUpdate, current: boolean): void;
    /** The masks are blurred on this thread when the ground is asked for. */
    reset(): void;
    readonly ready: boolean;
    /** Another number means other answers. */
    readonly version: number;
}

type Sample = ReturnType<typeof createBiomeSampler>;

function sampleOf(size: { w: number; h: number }, fields: readonly (Float32Array | null)[]): Sample {
    const read = createBiomeSampler(size, fields);

    return (u, v) => read(u * size.w, v * size.h);
}

export function createGroundSampler(
    getScene: () => TerrainScene | null,
    getMasks: () => MaskSet | null
): GroundSampler {
    /** Reads by the share of the width and of the height. */
    let sample: Sample | null = null;

    /** The last fields of the worker, whether shown or not. */
    let taken: (Float32Array | null)[] = [];

    let source: 'none' | 'expected' | 'worker' | 'page' = 'none';

    /** `taken` holds something `sample` does not know. */
    let news = false;

    let version = 0;

    const at = (x: number, y: number) => {
        const scene = getScene();

        const masks = getMasks();

        if (!scene || !masks) return null;

        sample ??= sampleOf(masks, biomeFields(masks));

        return sample(x / scene.size.w, y / scene.size.h);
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
        expect: () => {
            if (source === 'none') source = 'expected';
        },
        take: ({ w, h, fields }, current) => {
            news ||= fields.some((field) => field !== undefined);
            taken = fields.map((field, i) => (field === undefined ? (taken[i] ?? null) : field));

            if ((!current && source !== 'expected') || (!news && source === 'worker')) return;

            source = 'worker';
            news = false;
            sample = sampleOf({ w, h }, taken);
            version++;
        },
        reset: () => {
            source = 'page';
            sample = null;
            version++;
        },
        get ready() {
            return source !== 'expected';
        },
        get version() {
            return getMasks() ? version : -1;
        },
    };
}
