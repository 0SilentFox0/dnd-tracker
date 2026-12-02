import type { prisma as RealPrisma } from '../db';
import { createScopedDatabase } from '../server/content/write-context';
import { fakeOf } from './fake-modules';

type Db = typeof RealPrisma;

const offline = new Proxy({} as Db, {
    get(_, key) {
        if (typeof key === 'symbol') return undefined;

        throw new Error(
            `prisma.${key}: the real database is off in tests — call fakeModule('@/lib/db', ...) in this file`
        );
    },
});

// unfaked files keep the real write-context scoping (tests pass their own db to runContentWriteContext)
const scoped = createScopedDatabase(offline);

const fakePrisma = () =>
    fakeOf('@/lib/db')?.prisma as Record<PropertyKey, unknown> | undefined;

export const prisma = new Proxy({} as Db, {
    get: (_, key) =>
        (fakePrisma() ?? (scoped as unknown as Record<PropertyKey, unknown>))[
            key
        ],
    has: (_, key) => key in (fakePrisma() ?? scoped),
});
