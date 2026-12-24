import type { TerrainJobKind, TerrainMessage, TerrainReply } from '../terrain-jobs';
import { createTerrainRunner, transferOf } from '../terrain-runner';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

const byteLength = (value: unknown): number => {
    if (ArrayBuffer.isView(value)) return value.byteLength;

    if (typeof value !== 'object' || value === null) return 0;

    return Object.values(value).reduce((sum: number, item) => sum + byteLength(item), 0);
};

/** `toEqual` takes a second for a mask set. */
export const sameMasks = (a: MaskSet | null, b: MaskSet): boolean =>
    a?.w === b.w && a.h === b.h && a.data.length === b.data.length && a.data.every((mask, m) => mask.every((v, i) => v === b.data[m][i]));

/** A Worker that runs the real jobs when the test says so; messages are cloned and transferred as in a browser. */
export class FakeTerrainWorker {
    static all: FakeTerrainWorker[] = [];

    static get last(): FakeTerrainWorker {
        return FakeTerrainWorker.all[FakeTerrainWorker.all.length - 1];
    }

    onmessage: ((e: { data: TerrainReply }) => void) | null = null;

    onerror: (() => void) | null = null;

    readonly runner = createTerrainRunner();

    readonly inbox: TerrainMessage[] = [];

    readonly posted: { kind: TerrainJobKind; update?: 'full' | 'tiles'; bytes: number }[] = [];

    terminated = false;

    constructor() {
        FakeTerrainWorker.all.push(this);
    }

    postMessage(message: TerrainMessage, transfer: Transferable[]): void {
        const { job } = message;

        this.posted.push({
            kind: job.kind,
            ...(job.kind === 'scatter' && { update: job.update.kind }),
            bytes: byteLength(job),
        });
        this.inbox.push(structuredClone(message, { transfer }));
    }

    terminate(): void {
        this.terminated = true;
    }

    crash(): void {
        this.onerror?.();
    }

    /** Runs the oldest waiting job and hands its answer over; false when there is none. */
    async answer(reply?: Partial<TerrainReply>): Promise<boolean> {
        const message = this.inbox.shift();

        if (!message || this.terminated) return false;

        const made = reply?.ok === false ? null : await this.runner.run(message.job);

        const value = structuredClone(made, { transfer: transferOf(made) });

        this.onmessage?.({ data: { id: message.id, ok: true, kind: message.job.kind, value, ...reply } as TerrainReply });
        await Promise.resolve();

        return true;
    }
}

export function stubTerrainWorker(stub: (name: string, value: unknown) => void): typeof FakeTerrainWorker {
    FakeTerrainWorker.all = [];
    stub('Worker', FakeTerrainWorker);

    return FakeTerrainWorker;
}
