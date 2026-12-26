import type { AutoColumns } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { snapshotTiles } from '@/lib/utils/terrain/mask/tiles';
import type { TerrainPost, TerrainWorker } from '@/lib/workers/terrain-client';
import type { GroundUpdate, MaskUpdate, ScatterParams } from '@/lib/workers/terrain-jobs';

interface Change {
    rect: DirtyRect;
    masks?: number[];
}

export interface ScatterFeed {
    /** Pixels under `dirty` changed in the masks `only`; an omitted one means all of them. */
    touch(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    /** Asks for the stamps of the masks as they are when the job starts; a request still waiting is replaced. */
    request(params: ScatterParams): void;
    /** The worker gets the masks ahead of the next request, which then sends only tiles; the answer itself is not for show. */
    prime(params: ScatterParams): void;
    /** The result of the running job must not be shown any more. */
    outdate(): void;
    /** Settles once nothing runs or waits; null when that is so already. */
    readonly pending: Promise<void> | null;
    dispose(): void;
}

const shapeOf = (set: MaskSet) => `${set.w}x${set.h}x${set.data.length}`;

/** Runs the scatter in the worker, one job at a time, and sends it only the mask tiles that changed since the last one. */
export function createScatterFeed(
    worker: TerrainWorker,
    on: {
        /** Comes with every answer, because the next one tells only what changed since; `current` = with the stamps to show. */
        ground(update: GroundUpdate, current: boolean): void;
        stamps(auto: AutoColumns): void;
        failed(): void;
    }
): ScatterFeed {
    const me = {};

    let set: MaskSet | null = null;

    let sentShape = '';

    /** Null = the whole set has to be sent. */
    let changes: Change[] | null = null;

    let wanted: ScatterParams | null = null;

    let version = 0;

    let busy = false;

    let pending = Promise.resolve();

    let disposed = false;

    function changedTiles(masks: MaskSet, list: Change[]) {
        const seen = new Set<string>();

        const taken = (mask: number, tx: number, ty: number) => {
            const key = `${mask}:${tx}:${ty}`;

            if (seen.has(key)) return true;

            seen.add(key);

            return false;
        };

        return list.flatMap(({ rect, masks: only }) => snapshotTiles(masks, rect, only, taken));
    }

    function message(masks: MaskSet, params: ScatterParams): TerrainPost<'scatter'> {
        const known = changes && worker.holder === me && sentShape === shapeOf(masks) ? changes : null;

        const update: MaskUpdate = known
            ? { kind: 'tiles', tiles: changedTiles(masks, known) }
            : { kind: 'full', masks };

        changes = [];
        sentShape = shapeOf(masks);
        worker.holder = me;

        return {
            job: { kind: 'scatter', update, params },
            // only the tile copies made above may be given away, never a buffer of the editor
            transfer: update.kind === 'tiles' ? update.tiles.map((tile) => tile.before.buffer) : [],
        };
    }

    async function drain(): Promise<void> {
        busy = true;

        try {
            while (wanted && set && !disposed) {
                const [params, masks, asked] = [wanted, set, version];

                wanted = null;

                const job = worker.run(() => message(masks, params));

                const made = job && (await job.catch(() => null));

                if (disposed) continue;

                const current = !wanted && asked === version;

                if (made) on.ground(made.ground, current);

                if (!current) continue;

                if (made) on.stamps(made.stamps);
                else on.failed();
            }
        } finally {
            busy = false;
        }
    }

    function request(params: ScatterParams): void {
        wanted = params;

        if (!busy) pending = drain();
    }

    return {
        touch(next, dirty, only) {
            if (next !== set || !dirty) changes = null;
            else changes?.push({ rect: dirty, masks: only ? [...only] : undefined });

            set = next;
        },
        request,
        prime(params) {
            request(params);
            version++;
        },
        outdate() {
            version++;
        },
        get pending() {
            return busy ? pending : null;
        },
        dispose() {
            disposed = true;
        },
    };
}
