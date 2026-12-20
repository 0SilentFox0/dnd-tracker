import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => {
    const agg = () => vi.fn().mockResolvedValue({ _max: {} });

    return {
        battleEvent: agg(),
        characterLog: agg(),
        inventoryLog: agg(),
        worldTravelLog: agg(),
        quest: agg(),
        scenarioPage: agg(),
    };
});

vi.mock('@/lib/db', () => ({
    prisma: {
        battleEvent: { aggregate: m.battleEvent },
        characterLog: { aggregate: m.characterLog },
        inventoryLog: { aggregate: m.inventoryLog },
        worldTravelLog: { aggregate: m.worldTravelLog },
        quest: { aggregate: m.quest },
        scenarioPage: { aggregate: m.scenarioPage },
    },
}));

import { lastActivityAt } from '../activity';

const since = new Date('2026-12-17T10:00:00.000Z');

beforeEach(() => vi.clearAllMocks());

describe('lastActivityAt', () => {
    it('floors at since when nothing happened', async () => {
        expect(await lastActivityAt('c1', since)).toEqual(since);
    });

    it('returns the newest timestamp across sources', async () => {
        const newest = new Date('2026-12-17T11:30:00.000Z');

        m.characterLog.mockResolvedValue({
            _max: { createdAt: new Date('2026-12-17T10:20:00.000Z') },
        });
        m.quest.mockResolvedValue({ _max: { updatedAt: newest } });

        expect(await lastActivityAt('c1', since)).toEqual(newest);
    });

    it('limits battle events to personal-copy-free battles of the campaign since the start', async () => {
        await lastActivityAt('c1', since);

        expect(m.battleEvent.mock.calls[0][0].where).toEqual({
            createdAt: { gte: since },
            battle: {
                campaignId: 'c1',
                ownerUserId: null,
                OR: [{ completedAt: null }, { completedAt: { gte: since } }],
            },
        });
    });
});
