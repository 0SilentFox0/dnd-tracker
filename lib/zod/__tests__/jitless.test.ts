import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, it, vi } from 'vitest';
import { z } from 'zod';

const before = z.config().jitless;

afterAll(() => {
    z.config({ jitless: before });
});

it('switches off the zod parsers compiled from strings', async () => {
    vi.resetModules();
    await import('@/lib/zod/jitless');

    expect(z.config().jitless).toBe(true);
    expect(z.object({ a: z.number() }).parse({ a: 1 })).toEqual({ a: 1 });
});

// every browser global that evaluates schemas; the import must come before them
it.each(['instrumentation-client.ts', 'lib/workers/terrain.worker.ts'])(
    '%s loads it first',
    (file) => {
        expect(readFileSync(join(process.cwd(), file), 'utf8')).toMatch(
            /^import '@\/lib\/zod\/jitless';/
        );
    }
);

it('is kept by the bundler: a bare import survives only when it is listed', () => {
    const { sideEffects } = JSON.parse(
        readFileSync(join(process.cwd(), 'package.json'), 'utf8')
    ) as { sideEffects: string[] };

    expect(sideEffects).toContain('**/lib/zod/jitless.ts');
});
