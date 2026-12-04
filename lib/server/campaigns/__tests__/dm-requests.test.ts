import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    requireDM: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    notifyCharacterOwners: vi.fn(),
    markRead: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: m.requireDM,
    requireCampaignAccess: vi.fn(),
    requireCampaignDMOrDemoAccess: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        characterLog: {
            findMany: m.findMany,
            findFirst: m.findFirst,
            update: m.update,
        },
    },
}));
vi.mock('@/lib/server/notifications/notify', () => ({
    notifyCharacterOwners: m.notifyCharacterOwners,
}));
vi.mock('@/lib/server/notifications/store', () => ({ markRead: m.markRead }));

import { answerDmRequestHandler, listDmRequestsHandler } from '../dm-requests';

import { errorResponse } from '@/lib/utils/api/api-response';

const req = (body: unknown) =>
    new Request('http://x', {
        method: 'PATCH',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

const row = (id: string, data: Record<string, unknown>) => ({
    id,
    characterId: 'ch',
    data,
    createdAt: new Date('2026-01-01'),
    character: { name: 'Hero' },
});

describe('dm requests', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.requireDM.mockResolvedValue({ userId: 'dm' });
    });

    it('player is 403 on list and answer', async () => {
        m.requireDM.mockResolvedValue(errorResponse('forbidden', 403));

        expect((await listDmRequestsHandler('c1')).status).toBe(403);
        expect(
            (await answerDmRequestHandler(req({ answer: 'x' }), 'c1', 'l1'))
                .status
        ).toBe(403);
        expect(m.update).not.toHaveBeenCalled();
    });

    it('lists unanswered first with the character name', async () => {
        m.findMany.mockResolvedValue([
            row('a', { name: 'Augury', answer: 'yes', answeredAt: 'z' }),
            row('b', { name: 'Divination', question: 'Trap?' }),
        ]);

        const body = await (await listDmRequestsHandler('c1')).json();

        expect(body.map((r: { id: string }) => r.id)).toEqual(['b', 'a']);
        expect(body[0]).toMatchObject({
            characterName: 'Hero',
            spellName: 'Divination',
            question: 'Trap?',
            answer: null,
        });
        expect(m.findMany.mock.calls[0][0]).toMatchObject({
            where: { campaignId: 'c1', kind: 'dm_request' },
            take: 50,
        });
    });

    it('a row of another campaign is 404', async () => {
        m.findFirst.mockResolvedValue(null);

        const res = await answerDmRequestHandler(
            req({ answer: 'x' }),
            'c1',
            'l1'
        );

        expect(res.status).toBe(404);
        expect(m.findFirst.mock.calls[0][0].where).toMatchObject({
            campaignId: 'c1',
        });
    });

    it('rejects an empty answer', async () => {
        const res = await answerDmRequestHandler(
            req({ answer: '  ' }),
            'c1',
            'l1'
        );

        expect(res.status).toBe(400);
    });

    it('stores the answer, notifies the owner and marks the DM notification read', async () => {
        m.findFirst.mockResolvedValue({
            id: 'l1',
            characterId: 'ch',
            data: { name: 'Augury', answer: 'old' },
        });

        const res = await answerDmRequestHandler(
            req({ answer: ' Safe ' }),
            'c1',
            'l1'
        );

        expect(res.status).toBe(200);

        const data = m.update.mock.calls[0][0].data.data;

        expect(data).toMatchObject({ name: 'Augury', answer: 'Safe' });
        expect(typeof data.answeredAt).toBe('string');
        expect(m.notifyCharacterOwners).toHaveBeenCalledWith(
            expect.objectContaining({
                events: [{ characterId: 'ch', type: 'dmAnswer', refId: 'l1' }],
            })
        );
        expect(m.markRead).toHaveBeenCalledWith('dm', {
            campaignId: 'c1',
            types: ['dmRequest'],
            refIds: ['l1'],
        });
    });
});
