import { NextResponse } from 'next/server';
import { APICallError, RetryError } from 'ai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateSummaryHandler } from '../summary-handler';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';

const h = vi.hoisted(() => ({
    generate: vi.fn(),
    configured: vi.fn(),
    pick: vi.fn(),
    loadRow: vi.fn(),
    upsert: vi.fn(),
    limit: vi.fn(),
}));

const KEY = 'sk-secret-key-123';

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('ai', async (orig) => ({
    ...(await orig<object>()),
    generateObject: h.generate,
}));
vi.mock('@/lib/ai/provider/crypto', () => ({ isAiConfigured: h.configured }));
vi.mock('@/lib/ai/provider/dm-model', () => ({ pickDmSmartTextModel: h.pick }));
vi.mock('@/lib/db', () => ({
    prisma: { scenarioPage: { findUnique: vi.fn() } },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: vi.fn() }));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: h.limit,
    rateLimitResponse: () =>
        NextResponse.json({ error: 'rl' }, { status: 429 }),
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/server/scenario/summary-store', () => ({
    loadSummaryRow: h.loadRow,
    upsertSummary: h.upsert,
}));
vi.mock('@/lib/ai/chat/run-chat', () => ({ runChat: vi.fn() }));
vi.mock('@/lib/server/assistant/proposals', () => ({}));
vi.mock('@/lib/server/assistant/execution/runs', () => ({}));
vi.mock('@/lib/server/assistant/caller', () => ({}));
vi.mock('@/lib/ai/images/images', () => ({
    AiImageError: class extends Error {},
    generateSlideImage: vi.fn(),
}));
vi.mock('@/lib/ai/images/generated-images', () => ({}));
vi.mock('@/lib/ai/threads', () => ({}));
vi.mock('@/lib/ai/provider/settings', () => ({}));
vi.mock('@/lib/ai/chat/recovered-state', () => ({}));

const doc = (text: string) => ({
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: text
                ? [
                      { type: 'text', text },
                      {
                          type: 'mention',
                          attrs: { type: 'unit', id: 'u9', label: 'Ghost' },
                      },
                  ]
                : [],
        },
    ],
});

const content = (text: string) => ({
    legend: [],
    sections: [
        {
            id: 's1',
            title: 'Intro',
            played: false,
            rows: [{ id: 'r1', story: doc(text), notes: doc('') }],
        },
    ],
});

const page = (over: Record<string, unknown> = {}) => ({
    id: 'p1',
    campaignId: 'c1',
    version: 3,
    title: 'Cave',
    kind: 'scene',
    arc: null,
    content: content('The party enters the cave.'),
    ...over,
});

const generated = {
    overview: 'o',
    events: ['e'],
    secrets: [],
    entities: ['unit:u9', 'npc:unknown'],
    digest: 'd',
    relations: [],
};

const post = (body?: unknown) =>
    generateSummaryHandler(
        new Request('http://x', {
            method: 'POST',
            body: body === undefined ? undefined : JSON.stringify(body),
        }),
        'c1',
        'p1'
    );

const playSystem = (key: string) =>
    vi.mocked(apiAuth.requireDM).mockResolvedValue({
        userId: 'u1',
        isDM: true,
        campaign: { rules: { system: { key } } },
    } as never);

describe('generateSummaryHandler', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.configured.mockReturnValue(true);
        h.pick.mockResolvedValue({
            model: {},
            provider: 'anthropic',
            modelId: 'm1',
        });
        h.loadRow.mockResolvedValue(null);
        h.limit.mockResolvedValue({ allowed: true });
        h.generate.mockResolvedValue({
            object: generated,
            usage: { inputTokens: 10, outputTokens: 5 },
        });
        playSystem('homm');
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            page() as never
        );
    });

    it('player gets 403', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await post()).status).toBe(403);
        expect(h.generate).not.toHaveBeenCalled();
    });

    it.each([
        [
            'homm',
            'a D&D campaign set in the world of Heroes of Might and Magic V',
        ],
        ['dnd5e', 'a D&D 5e campaign in a classic heroic fantasy world'],
        [
            'wfrp',
            'a grim dark fantasy tabletop campaign, set in a muddy late-medieval world of plague, superstition, hidden cults and ordinary people in over their heads',
        ],
    ])('the prompt names the world of the %s campaign', async (key, world) => {
        playSystem(key);
        await post();

        expect(h.generate.mock.calls[0][0].prompt.split('\n')[0]).toBe(
            `You summarize one scenario page for the dungeon master of ${world}.`
        );
    });

    it('page of another campaign gets 404', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            page({ campaignId: 'other' }) as never
        );

        expect((await post()).status).toBe(404);
    });

    it('missing page gets 404', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(null);

        expect((await post()).status).toBe(404);
    });

    it('503 without AI secret', async () => {
        h.configured.mockReturnValue(false);

        expect((await post()).status).toBe(503);
    });

    it('400 AI_KEY_MISSING without a key', async () => {
        h.pick.mockResolvedValue(null);

        const res = await post();

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.AI_KEY_MISSING);
    });

    it('empty page gets 400 AI_SUMMARY_EMPTY and no model call', async () => {
        vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
            page({ content: content('') }) as never
        );

        const res = await post();

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.AI_SUMMARY_EMPTY);
        expect(h.generate).not.toHaveBeenCalled();
    });

    it('stores the row and drops unknown entity keys', async () => {
        const res = await post();

        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json).toMatchObject({ version: 3, stale: false });
        expect(json.summary.entities).not.toContain('npc:unknown');
        expect(h.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                pageId: 'p1',
                campaignId: 'c1',
                version: 3,
                provider: 'anthropic',
                model: 'm1',
                inputTokens: 10,
                outputTokens: 5,
            })
        );
    });

    it('second post at the same version reuses the stored row; force regenerates', async () => {
        await post();
        h.loadRow.mockResolvedValue({
            version: 3,
            summary: { ...generated, entities: [] },
            model: 'm1',
            createdAt: new Date(),
        });

        const cached = await post();

        expect(cached.status).toBe(200);
        expect(h.generate).toHaveBeenCalledTimes(1);
        expect(h.limit).toHaveBeenCalledTimes(1);

        await post({ force: true });

        expect(h.generate).toHaveBeenCalledTimes(2);
    });

    it('trims an overrun to the limits and saves it instead of failing', async () => {
        h.generate.mockResolvedValue({
            object: {
                overview: 'o'.repeat(900),
                events: Array.from({ length: 10 }, () => 'e'.repeat(300)),
                secrets: Array.from({ length: 7 }, () => 's'.repeat(300)),
                entities: [],
                digest: 'd'.repeat(500),
                relations: [],
            },
            usage: {},
        });

        const res = await post();

        const { summary } = await res.json();

        expect(res.status).toBe(200);
        expect(summary.overview).toHaveLength(600);
        expect(summary.events).toHaveLength(8);
        expect(summary.events[0]).toHaveLength(160);
        expect(summary.secrets).toHaveLength(5);
        expect(summary.secrets[0]).toHaveLength(200);
        expect(summary.digest).toHaveLength(300);
        expect(h.upsert).toHaveBeenCalledTimes(1);
    });

    it('rate limit blocks before the model', async () => {
        h.limit.mockResolvedValue({ allowed: false });

        expect((await post()).status).toBe(429);
        expect(h.generate).not.toHaveBeenCalled();
    });

    it('provider error gives 502 without leaking the key', async () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

        h.generate.mockRejectedValue(
            new APICallError({
                message: `bad ${KEY}`,
                url: `https://x?key=${KEY}`,
                requestBodyValues: { key: KEY },
                statusCode: 500,
            })
        );

        const res = await post();

        expect(res.status).toBe(502);
        expect(JSON.stringify(await res.json())).not.toContain(KEY);
        expect(JSON.stringify(spy.mock.calls)).not.toContain(KEY);
        expect(h.upsert).not.toHaveBeenCalled();
        spy.mockRestore();
    });

    it('logs the provider status of a retry error without the message', async () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

        const last = new APICallError({
            message: `bad ${KEY}`,
            url: 'https://x',
            requestBodyValues: { key: KEY },
            statusCode: 429,
        });

        h.generate.mockRejectedValue(
            new RetryError({
                message: `retries ${KEY}`,
                reason: 'maxRetriesExceeded',
                errors: [last],
            })
        );

        const res = await post();

        expect(res.status).toBe(502);
        expect(spy).toHaveBeenCalledWith('[ai summary]', 429);
        expect(JSON.stringify(spy.mock.calls)).not.toContain(KEY);
        spy.mockRestore();
    });

    it('saves with the version read before generation', async () => {
        h.generate.mockImplementation(async () => {
            vi.mocked(prisma.scenarioPage.findUnique).mockResolvedValue(
                page({ version: 4 }) as never
            );

            return { object: generated, usage: {} };
        });

        const res = await post();

        expect((await res.json()).version).toBe(3);
        expect(h.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                version: 3,
                inputTokens: null,
                outputTokens: null,
            })
        );
    });
});
