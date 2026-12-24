import type { Prisma } from '@prisma/client';

/** What a statement needs; a transaction has it and cannot open another one */
export interface RawTx {
    $queryRaw<T = unknown>(query: Prisma.Sql): Promise<T>;
}

export interface RawDb extends RawTx {
    $transaction<T>(
        fn: (tx: RawTx) => Promise<T>,
        options?: { timeout?: number; maxWait?: number }
    ): Promise<T>;
}
