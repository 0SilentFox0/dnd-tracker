import { PrismaClient } from '@prisma/client';

import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';

type QueryEvent = { query: string; duration: number };

const listeners = new Set<(event: QueryEvent) => void>();

// `lib/db` takes a client left here, so load this file before it: `await vi.hoisted(() => import(...))`
if (isLocalDevDatabaseEnv()) {
    if ('prisma' in globalThis)
        throw new Error('query-counter must be loaded before lib/db');

    const client = new PrismaClient({
        log: [{ emit: 'event', level: 'query' }],
    });

    client.$on('query', (event) => listeners.forEach((l) => l(event)));
    (globalThis as { prisma?: unknown }).prisma = client;
}

export type Counted<T> = { value: T; ms: number; queries: string[] };

/** Every statement sent to the database while `run` works, BEGIN and COMMIT included: each one is a round trip. */
export async function countQueries<T>(
    run: () => Promise<T>
): Promise<Counted<T>> {
    const queries: string[] = [];

    const listen = ({ query }: QueryEvent) => void queries.push(query);

    listeners.add(listen);

    const startedAt = performance.now();

    try {
        const value = await run();

        const ms = performance.now() - startedAt;

        // the engine reports the last statement a tick after the promise settles
        await new Promise((resolve) => setTimeout(resolve, 20));

        return { value, ms, queries };
    } finally {
        listeners.delete(listen);
    }
}
