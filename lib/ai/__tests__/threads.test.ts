import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    createThread,
    listThreads,
    resolveDefaultModel,
} from '@/lib/ai/threads';
import { AI_MODELS, defaultModelFor } from '@/lib/constants/platform/ai';
import { fakeModule } from '@/lib/test/fake-modules';

const prismaMock = {
    aiThread: { findMany: vi.fn(), create: vi.fn() },
    aiMessage: { findMany: vi.fn() },
    assistantRun: { findMany: vi.fn(async () => []) },
    aiCredential: { findUnique: vi.fn() },
};

fakeModule('@/lib/db', () => ({ prisma: prismaMock }));

const row = (id: string) => ({
    id,
    mode: 'live',
    scenarioPageId: null,
    title: id,
    provider: 'anthropic',
    model: 'm',
    updatedAt: new Date(0),
});

describe('threads', () => {
    beforeEach(() => vi.clearAllMocks());

    it('listThreads рахує токени всіх тредів одним запитом', async () => {
        prismaMock.aiThread.findMany.mockResolvedValue([
            row('a'),
            row('b'),
            row('c'),
        ]);
        prismaMock.aiMessage.findMany.mockResolvedValue([
            {
                threadId: 'a',
                metadata: { usage: { inputTokens: 10, outputTokens: 5 } },
            },
            {
                threadId: 'a',
                metadata: { usage: { inputTokens: 1, outputTokens: 2 } },
            },
            { threadId: 'b', metadata: {} },
        ]);

        const list = await listThreads('camp', 'dm');

        expect(prismaMock.aiMessage.findMany).toHaveBeenCalledTimes(1);
        expect(list.map((t) => t.usage)).toEqual([
            { inputTokens: 11, outputTokens: 7 },
            { inputTokens: null, outputTokens: null, partial: true },
            { inputTokens: 0, outputTokens: 0 },
        ]);
    });

    it('a crashed run without an assistant message is unknown usage, not a free request', async () => {
        prismaMock.aiThread.findMany.mockResolvedValue([row('a')]);
        prismaMock.aiMessage.findMany.mockResolvedValue([]);
        prismaMock.assistantRun.findMany.mockResolvedValueOnce([
            {
                id: 'run',
                threadId: 'a',
                resultRefs: {
                    usage: {
                        inputTokens: 17,
                        outputTokens: null,
                        partial: true,
                    },
                },
            },
        ] as never);
        expect((await listThreads('camp', 'dm'))[0].usage).toEqual({
            inputTokens: 17,
            outputTokens: null,
            partial: true,
        });
    });

    it('a completed run is not counted again beside its saved assistant message', async () => {
        prismaMock.aiThread.findMany.mockResolvedValue([row('a')]);
        prismaMock.aiMessage.findMany.mockResolvedValue([
            {
                id: 'assistant-run',
                threadId: 'a',
                metadata: { usage: { inputTokens: 17, outputTokens: 3 } },
            },
        ]);
        prismaMock.assistantRun.findMany.mockResolvedValueOnce([
            {
                id: 'run',
                threadId: 'a',
                resultRefs: {
                    usage: { inputTokens: 17, outputTokens: 3, partial: true },
                },
            },
        ] as never);
        expect((await listThreads('camp', 'dm'))[0].usage).toEqual({
            inputTokens: 17,
            outputTokens: 3,
        });
    });

    it('createThread без model бере defaultModel ключа', async () => {
        prismaMock.aiThread.create.mockResolvedValue(row('x'));

        const known = AI_MODELS.anthropic[AI_MODELS.anthropic.length - 1].id;

        prismaMock.aiCredential.findUnique.mockResolvedValue({
            defaultModel: known,
        });
        await createThread('camp', 'dm', {
            mode: 'live',
            provider: 'anthropic',
        });

        expect(prismaMock.aiThread.create.mock.calls[0][0].data.model).toBe(
            known
        );
    });

    it('resolveDefaultModel: невідома модель ключа → дефолт режиму', async () => {
        prismaMock.aiCredential.findUnique.mockResolvedValue({
            defaultModel: 'nope',
        });

        expect(await resolveDefaultModel('dm', 'anthropic', 'scenario')).toBe(
            defaultModelFor('anthropic', 'scenario')
        );
    });
});
