import type { AutoColumns } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { scatterColumns } from '@/lib/utils/canvas/terrain/world/scatter/auto-entries';
import { createScatterFeed } from '@/lib/utils/canvas/terrain/world/scatter/feed';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/scatter/ground-sample';
import { scatterKeyOf, scatterParamsOf } from '@/lib/utils/canvas/terrain/world/scatter/key';
import { dropScatter, takeScatter } from '@/lib/utils/canvas/terrain/world/scatter/ready-scatter';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { GroundUpdate } from '@/lib/workers/terrain-jobs';
import type { TerrainScene } from '@/types/maps/terrain';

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

interface ScatterEvents {
    /** The masks have settled: the relief is derived again. */
    settled(): void;
    ground: Pick<GroundSampler, 'expect' | 'take' | 'reset'>;
    stamps(auto: AutoColumns): void;
}

/** Scatters on this thread, measured. */
function scatterHere(scene: TerrainScene, set: MaskSet): AutoColumns {
    performance.clearMarks('terrain:scatter-start');
    performance.clearMeasures('terrain:scatter');
    performance.mark('terrain:scatter-start');

    const auto = scatterColumns(set, scatterParamsOf(scene));

    performance.measure('terrain:scatter', 'terrain:scatter-start');

    return auto;
}

/** Automatic stamps of a world: which scatter is current, where it runs and when its result is shown. */
export function createAutoScatter(worker: TerrainWorker, on: ScatterEvents): AutoScatter {
    let scene: TerrainScene | null = null;

    let set: MaskSet | null = null;

    let key = '';

    let changed = false;

    let disposed = false;

    let last: AutoColumns | null = null;

    /** The stamps came with the map: the worker has not seen its masks yet. */
    let unseen = false;

    function show(auto: AutoColumns): void {
        last = auto;
        on.stamps(auto);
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
        show(scatterHere(scene, set));
    }

    async function settleAsync(onReady: () => void): Promise<void> {
        if (scene && set && changed) {
            changed = false;
            on.settled();

            const made = takeScatter(scene, set);

            unseen = !!made;

            if (made) {
                feed.outdate();
                on.ground.take(made.ground, true);
                show(made.stamps);
            } else {
                on.ground.expect();
                feed.request(scatterParamsOf(scene));
            }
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

            if (dirty) dropScatter(next);

            if (!unseen || !dirty || !scene) return;

            unseen = false;
            feed.prime(scatterParamsOf(scene));
        },
        settle,
        settleAsync,
        async renew() {
            await settleAsync(() => undefined);

            if (disposed) return;

            // a change that came during the wait
            settle();
            on.settled();

            if (last) show(last);
        },
        dispose() {
            disposed = true;
            feed.dispose();
        },
    };
}
