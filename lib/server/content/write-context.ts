import type { Prisma, PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';

import { bumpContentVersion } from '@/lib/server/campaigns/version';

export type ContentEffect = () => void | Promise<void>;

export interface ContentWriteContext {
    campaignId: string;
    db: object;
    afterCommit: ContentEffect[];
    onTrackFileRemoved?: (url: string) => void;
    origin?: 'assistant';
    dirty?: boolean;
}

const context = new AsyncLocalStorage<ContentWriteContext>();

interface OpenTransaction {
    tx: object;
    open: boolean;
}

const transaction = new AsyncLocalStorage<OpenTransaction>();

/** The innermost interactive transaction opened through the scoped database, until it settles. */
export const currentTransaction = (): object | undefined => {
    const store = transaction.getStore();

    return store?.open ? store.tx : undefined;
};

interface ContentBumpBatch {
    campaignId: string;
    dirty: boolean;
}

export const bumpBatch = new AsyncLocalStorage<ContentBumpBatch>();

export const currentContentWrite = () => context.getStore();

/** Runs fn with no inherited write/transaction scope (e.g. `after()` callbacks that outlive the request transaction). */
export const outsideWriteScope = <R>(fn: () => R): R =>
    context.exit(() => transaction.exit(fn));

export function runContentWriteContext<T>(
    campaignId: string,
    db: object,
    callback: () => Promise<T>,
    afterCommit: ContentEffect[] = []
): Promise<T> {
    const store: ContentWriteContext = { campaignId, db, afterCommit };

    return context.run(store, async () => {
        const value = await callback();

        const batch = bumpBatch.getStore();

        if (store.dirty && batch?.campaignId === campaignId) batch.dirty = true;
        else if (store.dirty)
            await bumpContentVersion(
                db as Prisma.TransactionClient,
                campaignId
            );

        return value;
    });
}

export function markContentDirty() {
    const current = context.getStore();

    if (current) current.dirty = true;
}

/** Existing domain guards must share the transaction too, including helpers importing prisma. */
export function createScopedDatabase<T extends object>(
    base: T
): T & Pick<PrismaClient, '$transaction'> {
    const scoped = new Proxy(base, {
        get(target, property) {
            const current = context.getStore();

            const db = current?.db ?? target;

            if (current && property === '$transaction')
                return (callback: unknown) =>
                    typeof callback === 'function'
                        ? callback(db)
                        : Promise.all(callback as Promise<unknown>[]);

            if (property === '$transaction') {
                return (callback: unknown, ...rest: unknown[]) => {
                    const open: unknown = Reflect.get(target, '$transaction');

                    if (typeof open !== 'function')
                        throw new TypeError(
                            'The scoped database has no $transaction'
                        );

                    if (typeof callback !== 'function')
                        return open.call(target, callback, ...rest);

                    return open.call(
                        target,
                        async (tx: object) => {
                            const store: OpenTransaction = { tx, open: true };

                            try {
                                return await transaction.run(store, () =>
                                    callback(tx)
                                );
                            } finally {
                                store.open = false;
                            }
                        },
                        ...rest
                    );
                };
            }

            const value = Reflect.get(db, property);

            return typeof value === 'function' ? value.bind(db) : value;
        },
    });

    // the proxy answers `$transaction` itself, also over a transaction client that has none
    return scoped as T & Pick<PrismaClient, '$transaction'>;
}

export async function runContentEffects(effects: ContentEffect[]) {
    const results = await Promise.allSettled(
        effects.map(async (effect) => effect())
    );

    for (const r of results)
        if (r.status === 'rejected')
            console.error('[content] after-commit effect failed', r.reason);
}

export function afterContentCommit(effect: ContentEffect) {
    const current = context.getStore();

    if (current) current.afterCommit.push(effect);
    else void runContentEffects([effect]);
}
