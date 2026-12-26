import { Prisma, PrismaClient } from '@prisma/client';

import { SEEDED } from './seeded-random';

import { assertLocalTarget } from '@/scripts/shared/db-target/local-target';

type ReadArgs = { orderBy?: unknown };

const keyOrder = new Map(
    Prisma.dmmf.datamodel.models.map((m) => {
        const id = m.fields.find((f) => f.isId)?.name;

        const fields = id ? [id] : (m.primaryKey?.fields ?? []);

        return [m.name, fields.map((name) => ({ [name]: 'asc' }))];
    })
);

/** The primary key closes every order: rows without one come in heap order, which differs between runs. */
export const withKeyOrder = <T extends ReadArgs>(
    model: string,
    args: T
): T => ({
    ...args,
    orderBy: [args.orderBy ?? [], keyOrder.get(model) ?? []].flat(),
});

// lib/db takes the client from the global when one is there, so the game code reads through this one too
if (SEEDED) {
    assertLocalTarget(process.env.DATABASE_URL);

    (globalThis as { prisma?: unknown }).prisma = new PrismaClient({
        log: ['error'],
    }).$extends({
        query: {
            $allModels: {
                findMany: ({ model, args, query }) =>
                    query(withKeyOrder(model, args)),
                findFirst: ({ model, args, query }) =>
                    query(withKeyOrder(model, args)),
                findFirstOrThrow: ({ model, args, query }) =>
                    query(withKeyOrder(model, args)),
            },
        },
    });
}
