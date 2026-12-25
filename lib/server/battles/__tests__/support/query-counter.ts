import { PrismaClient } from '@prisma/client';
import { connect, createServer } from 'node:net';

import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';

type QueryEvent = { query: string; duration: number };

const listeners = new Set<(event: QueryEvent) => void>();

let received = 0;

/** The database behind a local port that counts what it sends back: the client reports statements, not bytes. */
async function countedUrl(databaseUrl: string): Promise<string> {
    const url = new URL(databaseUrl);

    const target = { host: url.hostname, port: Number(url.port) };

    const proxy = createServer((client) => {
        const database = connect(target);

        database.on('data', (chunk) => {
            received += chunk.length;
        });
        client.pipe(database).pipe(client);
        client.on('error', () => database.destroy());
        database.on('error', () => client.destroy());
        client.unref();
        database.unref();
    });

    await new Promise<void>((resolve) => {
        proxy.listen(0, '127.0.0.1', resolve);
    });
    proxy.unref();

    const address = proxy.address();

    if (!address || typeof address === 'string')
        throw new Error('the counting proxy has no port');

    url.hostname = '127.0.0.1';
    url.port = String(address.port);

    return url.toString();
}

// `lib/db` takes a client left here, so load this file before it: `await vi.hoisted(() => import(...))`
if (isLocalDevDatabaseEnv()) {
    if ('prisma' in globalThis)
        throw new Error('query-counter must be loaded before lib/db');

    const client = new PrismaClient({
        log: [{ emit: 'event', level: 'query' }],
        datasources: {
            db: { url: await countedUrl(process.env.DATABASE_URL as string) },
        },
    });

    client.$on('query', (event) => listeners.forEach((l) => l(event)));
    (globalThis as { prisma?: unknown }).prisma = client;
}

export type Counted<T> = {
    value: T;
    ms: number;
    queries: string[];
    /** Sent by the database, protocol included */
    bytes: number;
};

/** Every statement sent to the database while `run` works, BEGIN and COMMIT included: each one is a round trip. */
export async function countQueries<T>(
    run: () => Promise<T>
): Promise<Counted<T>> {
    const queries: string[] = [];

    const listen = ({ query }: QueryEvent) => void queries.push(query);

    listeners.add(listen);

    const receivedBefore = received;

    const startedAt = performance.now();

    try {
        const value = await run();

        const ms = performance.now() - startedAt;

        // the engine reports the last statement a tick after the promise settles
        await new Promise((resolve) => setTimeout(resolve, 20));

        return { value, ms, queries, bytes: received - receivedBefore };
    } finally {
        listeners.delete(listen);
    }
}
