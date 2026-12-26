import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: vi.fn(async () => {}) },
}));
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

import { toolRequestKey } from '@/lib/ai/tools/request-key';
import { createActionCatalog } from '@/lib/server/assistant/catalog';
import { createAssistantExecutor } from '@/lib/server/assistant/execution/execute';
import { createAssistantRunStore } from '@/lib/server/assistant/execution/runs';
import type { AssistantCaller } from '@/lib/server/assistant/types';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const database = vi.hoisted(() => ({
    client: undefined as PrismaClient | undefined,
}));

vi.mock('@/lib/db', async () => {
    const { createScopedDatabase } = await import(
        '@/lib/server/content/write-context'
    );

    const base = new Proxy({} as PrismaClient, {
        get(_target, key) {
            if (!database.client) throw new Error('FIXTURE_DATABASE_NOT_READY');

            const value = Reflect.get(database.client, key);

            return typeof value === 'function'
                ? value.bind(database.client)
                : value;
        },
    });

    return { prisma: createScopedDatabase(base) };
});

const url = singleConnectionDatabaseUrl('DATABASE_URL');

const connect = () =>
    new PrismaClient({ datasources: { db: { url } }, log: [] });

const db = connect();

const second = connect();

database.client = db;

const marker = `release-${randomUUID()}`;

let campaignId: string;

let threadId: string;

const caller = (runId?: string): AssistantCaller => ({
    actor: {
        campaignId,
        userId: marker,
        isDM: true,
        via: 'session',
        scopes: null,
    },
    channel: 'chat',
    threadId,
    tokenId: null,
    locale: 'uk' as const,
    ...(runId && { runId }),
});

const store = createAssistantRunStore({ db });

const other = createAssistantRunStore({ db: second });

let atWork: (() => Promise<void>) | undefined;

const executor = createAssistantExecutor({
    db,
    catalog: createActionCatalog([
        {
            id: 'campaign.settings',
            title: 'Test',
            description: 'Owned fixture only',
            input: z.object({}),
            need: { access: 'dm', scope: 'campaign:write' },
            effect: 'write',
            confirmation: 'standard',
            prepare: async () => ({
                summary: 'Test',
                targets: [],
                changes: [],
                warnings: [],
                effects: [],
                preconditions: {},
            }),
            execute: async (ctx) => {
                await ctx.db.campaign.update({
                    where: { id: campaignId },
                    data: { maxLevel: { increment: 1 } },
                });
                await atWork?.();

                return { data: { saved: true }, affected: [], warnings: [] };
            },
        },
    ]),
});

const begin = async (text: string) =>
    (await store.beginAssistantRun(caller(), randomUUID(), { text })).run;

const write = (runId: string, call = 'call') =>
    executor.dispatchAction(caller(runId), {
        actionId: 'campaign.settings',
        requestId: toolRequestKey(runId, call),
        input: {},
    });

const level = async () =>
    (await db.campaign.findUniqueOrThrow({ where: { id: campaignId } }))
        .maxLevel;

const setMode = (executionMode: 'auto' | 'review') =>
    db.aiThread.update({ where: { id: threadId }, data: { executionMode } });

const complete = (runId: string) =>
    store.finishAssistantRun(runId, { status: 'completed' });

const isStale = { status: 409 };

describe.skipIf(!isLocalDevDatabaseEnv())('a finished chat run', () => {
    beforeAll(async () => {
        await db.user.create({
            data: {
                id: marker,
                email: `${marker}@example.invalid`,
                displayName: marker,
            },
        });
        campaignId = (
            await db.campaign.create({
                data: {
                    name: marker,
                    dmUserId: marker,
                    inviteCode: randomUUID(),
                    maxLevel: 1,
                    members: { create: { userId: marker, role: 'dm' } },
                },
            })
        ).id;
    });

    beforeEach(async () => {
        atWork = undefined;
        threadId = (
            await db.aiThread.create({
                data: {
                    campaignId,
                    userId: marker,
                    title: marker,
                    provider: 'anthropic',
                    model: 'test',
                    mode: 'live',
                },
            })
        ).id;
    });

    afterAll(async () => {
        await db.assistantReceipt.deleteMany({ where: { userId: marker } });

        if (campaignId) await db.campaign.delete({ where: { id: campaignId } });

        await db.user.deleteMany({ where: { id: marker } });
        await db.$disconnect();
        await second.$disconnect();
    });

    it('frees the thread at once and the next message starts a run', async () => {
        const run = await begin('First');

        await complete(run.id);
        expect(await store.releaseAssistantRun(caller(), run.id)).toBe(true);
        expect((await store.readAssistantRuns(caller())).runs).toMatchObject([
            { status: 'completed', holdsThread: false },
        ]);

        const next = await begin('Second');

        expect(next.id).not.toBe(run.id);
        expect(
            await store.beginAssistantRun(caller(), run.requestId, {
                text: 'First',
            })
        ).toMatchObject({ replayed: true, run: { id: run.id } });
    });

    it('two messages sent at the same moment give one run', async () => {
        const run = await begin('First');

        await complete(run.id);
        await store.releaseAssistantRun(caller(), run.id);

        const sent = await Promise.allSettled([
            store.beginAssistantRun(caller(), randomUUID(), { text: 'A' }),
            other.beginAssistantRun(caller(), randomUUID(), { text: 'B' }),
        ]);

        expect(sent.map((r) => r.status).sort()).toEqual([
            'fulfilled',
            'rejected',
        ]);
        expect(
            sent.find((r) => r.status === 'rejected')
        ).toMatchObject({ reason: { status: 409 } });
        expect(
            await db.assistantRun.count({ where: { activeThreadId: threadId } })
        ).toBe(1);
        expect(
            await db.aiMessage.count({ where: { threadId, role: 'user' } })
        ).toBe(2);
    });

    it('can write no more: a late tool call leaves no proposal and no change', async () => {
        const run = await begin('First');

        const pending = await write(run.id);

        if (pending.kind !== 'pending') throw new Error('EXPECTED_PENDING');

        await complete(run.id);
        await store.releaseAssistantRun(caller(), run.id);

        const before = await level();

        for (const mode of ['review', 'auto'] as const) {
            await setMode(mode);
            await expect(write(run.id, `late-${mode}`)).rejects.toMatchObject(
                isStale
            );
        }

        await expect(
            executor.rejectIntent(caller(run.id), pending.intent.id)
        ).rejects.toMatchObject(isStale);
        expect(await level()).toBe(before);
        expect(
            await db.assistantIntent.findMany({
                where: { threadId },
                select: { id: true, status: true },
            })
        ).toEqual([{ id: pending.intent.id, status: 'pending' }]);
        // the DM still confirms what the finished run proposed
        expect(
            await executor.confirmIntent(caller().actor, pending.intent.id)
        ).toMatchObject({ status: 'applied' });
    });

    it('waits with the release for a write that has already begun', async () => {
        const run = await begin('First');

        await setMode('auto');
        await complete(run.id);

        let released: Promise<boolean> | undefined;

        const order: string[] = [];

        atWork = async () => {
            released = other
                .releaseAssistantRun(caller(), run.id)
                .finally(() => order.push('released'));
            await new Promise((resolve) => setTimeout(resolve, 300));
            order.push('written');
        };

        expect(await write(run.id)).toMatchObject({ kind: 'result' });
        expect(await released).toBe(true);
        expect(order).toEqual(['written', 'released']);
    });

    it('keeps the lease of a stopped, failed or unfinished run', async () => {
        const stopped = await begin('First');

        await store.cancelAssistantRun(caller(), stopped.requestId);
        await complete(stopped.id);
        expect(await store.releaseAssistantRun(caller(), stopped.id)).toBe(
            false
        );
        await db.assistantRun.update({
            where: { id: stopped.id },
            data: { abortRequested: false },
        });

        for (const status of ['cancelled', 'failed'] as const) {
            await store.finishAssistantRun(stopped.id, { status });
            expect(await store.releaseAssistantRun(caller(), stopped.id)).toBe(
                false
            );
        }

        await expect(begin('Second')).rejects.toMatchObject({ status: 409 });
        expect((await store.readAssistantRuns(caller())).runs).toMatchObject([
            { status: 'failed', holdsThread: true },
        ]);
    });

    it('frees a run that failed before it reached the provider when asked to', async () => {
        const run = await begin('First');

        await store.finishAssistantRun(run.id, { status: 'failed' });
        expect(
            await store.releaseAssistantRun(caller(), run.id, 'failed')
        ).toBe(true);
        expect((await begin('Second')).id).not.toBe(run.id);
    });

    it.each([
        { status: 'executing', effectsStatus: 'pending' },
        { status: 'unknown', effectsStatus: 'unknown' },
        { status: 'applied', effectsStatus: 'unknown' },
    ])('keeps the lease beside a receipt that is $status / $effectsStatus', async (state) => {
        const run = await begin('First');

        await setMode('auto');
        await write(run.id);
        await db.assistantReceipt.updateMany({
            where: { requestId: { startsWith: `${run.id}_` } },
            data: state,
        });
        await complete(run.id);
        expect(await store.releaseAssistantRun(caller(), run.id)).toBe(false);
        await expect(begin('Second')).rejects.toMatchObject({ status: 409 });
    });

    it('failed effects of a freed run are settled by the next message', async () => {
        const run = await begin('First');

        await setMode('auto');
        await write(run.id);

        const where = { requestId: { startsWith: `${run.id}_` } };

        await db.assistantReceipt.updateMany({
            where,
            data: { effectsStatus: 'failed' },
        });
        await complete(run.id);
        expect(await store.releaseAssistantRun(caller(), run.id)).toBe(true);
        await begin('Second');
        expect(
            await db.assistantReceipt.findFirstOrThrow({ where })
        ).toMatchObject({ effectsStatus: 'complete' });
    });
});
