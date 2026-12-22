import type { TerrainJob, TerrainJobResult } from '@/lib/workers/terrain-jobs';

interface Pending {
    resolve(v: TerrainJobResult): void;
    reject(e: Error): void;
}

let worker: Worker | null = null;

let broken = false;

let nextId = 1;

const pending = new Map<number, Pending>();

function failAll(error: Error) {
    for (const p of pending.values()) p.reject(error);
    pending.clear();
}

function spawn(): Worker | null {
    if (broken || typeof Worker === 'undefined') return null;

    if (worker) return worker;

    try {
        const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });

        w.onmessage = (e: MessageEvent<{ id: number; ok: boolean; value?: TerrainJobResult; error?: string }>) => {
            const p = pending.get(e.data.id);

            pending.delete(e.data.id);

            if (!p) return;

            if (e.data.ok) p.resolve(e.data.value as TerrainJobResult);
            else p.reject(new Error(e.data.error));
        };

        w.onerror = () => {
            broken = true;
            worker = null;
            failAll(new Error('terrain worker failed'));
        };

        worker = w;

        return w;
    } catch {
        broken = true;

        return null;
    }
}

/** Runs a terrain job off the main thread; null when workers are unavailable so the caller can fall back. */
export function runTerrainJob(job: TerrainJob): Promise<TerrainJobResult> | null {
    const w = spawn();

    if (!w) return null;

    return new Promise((resolve, reject) => {
        const id = nextId++;

        pending.set(id, { resolve, reject });
        w.postMessage({ id, job });
    });
}
