import '@/lib/zod/jitless';
import type { TerrainMessage, TerrainReply } from '@/lib/workers/terrain-jobs';
import { createTerrainRunner, transferOf } from '@/lib/workers/terrain-runner';

const runner = createTerrainRunner();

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
