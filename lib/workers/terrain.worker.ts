import '@/lib/zod/jitless';
import type { TerrainMessage, TerrainReply, TerrainResult } from '@/lib/workers/terrain-jobs';
import { createTerrainRunner } from '@/lib/workers/terrain-runner';

const runner = createTerrainRunner();

/** Buffers made for the answer only; the masks of a scatter stay here. */
const transferOf = (value: TerrainResult['value']): Transferable[] => (value && 'flow' in value ? [value.m.buffer, value.flow.buffer] : []);

const reply = (message: TerrainReply) => self.postMessage(message, { transfer: message.ok ? transferOf(message.value) : [] });

self.addEventListener('message', async (e: MessageEvent<TerrainMessage>) => {
    const { id, job } = e.data;

    try {
        reply({ id, ok: true, kind: job.kind, value: await runner.run(job) });
    } catch (error) {
        reply({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
});

// nobody would answer an unreadable message: throwing makes the page restart the worker
self.addEventListener('messageerror', () => {
    throw new Error('terrain worker: unreadable message');
});
