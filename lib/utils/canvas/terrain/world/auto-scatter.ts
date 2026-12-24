import { atlasToneOf, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { AutoStampEntry } from '@/lib/utils/canvas/terrain/stamp-batch';
import { autoStampEntries } from '@/lib/utils/canvas/terrain/world/auto-entries';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { createScatterFeed } from '@/lib/utils/canvas/terrain/world/scatter-feed';
import { scatterKeyOf } from '@/lib/utils/canvas/terrain/world/scatter-key';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { AutoStamp } from '@/lib/utils/terrain/world/auto-stamp-types';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/auto-stamps';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { GroundUpdate, ScatterParams } from '@/lib/workers/terrain-jobs';
import type { TerrainScene } from '@/types/terrain';

export interface AutoScatter {
    /** True when the scene asks for another scatter: the stamps shown so far are void. */
    setScene(scene: TerrainScene): boolean;
    touch(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    /** Scatters on this thread. */
    settle(): void;
    /** Scatters in the worker; `onReady` fires right away and again once the stamps are there; resolves then. */
    settleAsync(onReady: () => void): Promise<void>;
    /** Resolves when the stamps of the current masks are shown, derived anew from a scatter that is reused if it is current. */
    renew(): Promise<void>;
    dispose(): void;
}

const paramsOf = (scene: TerrainScene): ScatterParams => ({
    size: scene.size,
    seed: scene.seed,
    style: scene.style,
    worldScale: worldScaleOf(scene),
    look: stampLookOf(scene),
    tone: atlasToneOf(scene),
});

/** Automatic stamps of a world: which scatter is current, where it runs and when its result is shown. */
export function createAutoScatter(
    worker: TerrainWorker,
    on: {
        /** The masks have settled: the relief is derived again. */
        settled(): void;
        ground: Pick<GroundSampler, 'expect' | 'take' | 'reset'>;
        stamps(entries: AutoStampEntry[]): void;
    }
): AutoScatter {
    let scene: TerrainScene | null = null;

    let set: MaskSet | null = null;

    let key = '';

    let changed = false;

    let disposed = false;

    let last: { auto: AutoStamp[]; params: ScatterParams } | null = null;

    function show(auto: AutoStamp[], params: ScatterParams): void {
        const { size, style, worldScale, tone } = params;

        last = { auto, params };
        on.stamps(autoStampEntries(auto, size, style, worldScale, tone));
    }

    const feed = createScatterFeed(worker, {
        ground: (update: GroundUpdate, current: boolean) => on.ground.take(update, current),
        stamps: show,
        failed: () => {
            changed = true;
            settle();
        },
    });

    function settle(): void {
        if (!scene || !set || !changed) return;

        changed = false;
        feed.outdate();
        on.ground.reset();
        on.settled();
        performance.clearMarks('terrain:scatter-start');
        performance.clearMeasures('terrain:scatter');
        performance.mark('terrain:scatter-start');

        const params = paramsOf(scene);

        const auto = scatterAutoStamps(set, params.size, params.seed, params.style, params.worldScale, params.look, params.tone);

        performance.measure('terrain:scatter', 'terrain:scatter-start');
        show(auto, params);
    }

    async function settleAsync(onReady: () => void): Promise<void> {
        if (scene && set && changed) {
            changed = false;
            on.settled();
            on.ground.expect();
            feed.request(paramsOf(scene));
        }

        onReady();

        if (!feed.pending) return;

        await feed.pending;

        if (!disposed) onReady();
    }

    return {
        setScene(next) {
            scene = next;

            const nextKey = scatterKeyOf(next);

            if (nextKey === key) return false;

            key = nextKey;
            changed = true;
            last = null;
            feed.outdate();

            return true;
        },
        touch(next, dirty, only) {
            set = next;
            changed = true;
            feed.touch(next, dirty, only);
        },
        settle,
        settleAsync,
        async renew() {
            await settleAsync(() => undefined);

            if (disposed) return;

            // a change that came during the wait
            settle();
            on.settled();

            if (last) show(last.auto, last.params);
        },
        dispose() {
            disposed = true;
            feed.dispose();
        },
    };
}
