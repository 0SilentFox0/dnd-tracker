import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    battleFindMany: vi.fn(),
    groupBy: vi.fn(),
    logFindMany: vi.fn(),
    questFindMany: vi.fn(),
    travelFindMany: vi.fn(),
    markerFindMany: vi.fn(),
    characterFindMany: vi.fn(),
    queryRaw: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        battleScene: { findMany: m.battleFindMany },
        battleEvent: { groupBy: m.groupBy },
        characterLog: { findMany: m.logFindMany },
        quest: { findMany: m.questFindMany },
        worldTravelLog: { findMany: m.travelFindMany },
        worldMarker: { findMany: m.markerFindMany },
        character: { findMany: m.characterFindMany },
        $queryRaw: m.queryRaw,
    },
}));

import { loadSessionSources } from '../summary-sources';

const w = {
    start: new Date('2026-12-17T10:00:00.000Z'),
    end: new Date('2026-12-17T12:00:00.000Z'),
};

const startState = { quests: [], playedSections: [] };

const sql = (call: unknown[]) => (call[0] as string[]).join('?');

beforeEach(() => {
    vi.clearAllMocks();
    m.battleFindMany.mockResolvedValue([]);
    m.groupBy.mockResolvedValue([]);
    m.logFindMany.mockResolvedValue([]);
    m.questFindMany.mockResolvedValue([]);
    m.travelFindMany.mockResolvedValue([]);
    m.markerFindMany.mockResolvedValue([]);
    m.characterFindMany.mockResolvedValue([]);
    m.queryRaw.mockResolvedValue([]);
});

describe('loadSessionSources', () => {
    it('queries campaign battles without personal copies overlapping the window', async () => {
        await loadSessionSources('c1', w, startState);

        expect(m.battleFindMany.mock.calls[0][0].where).toEqual({
            campaignId: 'c1',
            ownerUserId: null,
            startedAt: { lt: w.end },
            OR: [{ completedAt: null }, { completedAt: { gte: w.start } }],
        });
    });

    it('never selects heavy columns', async () => {
        m.battleFindMany.mockResolvedValue([
            {
                id: 'b1',
                name: 'x',
                status: 'completed',
                currentRound: 1,
                startedAt: w.start,
                completedAt: w.end,
            },
        ]);
        m.logFindMany.mockResolvedValue([
            { characterId: 'c', kind: 'xp', data: {}, createdAt: w.start },
        ]);

        await loadSessionSources('c1', w, startState);

        const heavy = /resultText|(SELECT|,)\s*p\.content\b(?!\s*->)|(SELECT|,)\s*e\.details\b(?!\s*->)|\bSELECT \*\s+FROM battle_events/;

        for (const call of m.queryRaw.mock.calls)
            expect(sql(call)).not.toMatch(heavy);

        expect(m.battleFindMany.mock.calls[0][0].select).not.toHaveProperty(
            'participants'
        );
        expect(m.logFindMany.mock.calls[0][0].where.kind).toEqual({
            in: ['xp', 'advance', 'battle_result'],
        });
    });

    it('skips the quest query without a start state', async () => {
        await loadSessionSources('c1', w, null);

        expect(m.questFindMany).not.toHaveBeenCalled();
    });

    it('maps the battle result to a winner and drops stale untouched battles', async () => {
        const base = {
            name: 'n',
            status: 'active',
            currentRound: 2,
            completedAt: null,
        };

        m.battleFindMany.mockResolvedValue([
            { ...base, id: 'done', startedAt: w.start, completedAt: w.end },
            { ...base, id: 'stale', startedAt: new Date('2026-01-01') },
            { ...base, id: 'carried', startedAt: new Date('2026-12-16') },
        ]);
        m.groupBy.mockResolvedValue([{ battleId: 'carried' }]);
        m.queryRaw.mockImplementation(async (...args: unknown[]) =>
            sql(args).includes("e.type = 'end_turn'")
                ? [{ battleId: 'done', result: 'victory' }]
                : []
        );

        const s = await loadSessionSources('c1', w, startState);

        expect(s.battles.map((b) => [b.id, b.winner])).toEqual([
            ['done', 'party'],
            ['carried', null],
        ]);
    });

    it('resolves marker and character names in one query each', async () => {
        m.logFindMany.mockResolvedValue([
            { characterId: 'h1', kind: 'xp', data: { amount: 1 }, createdAt: w.start },
            { characterId: 'h1', kind: 'xp', data: {}, createdAt: w.start },
        ]);
        m.characterFindMany.mockResolvedValue([{ id: 'h1', name: 'Ayla' }]);
        m.travelFindMany.mockResolvedValue([
            { kind: 'travel', rest: 'long', toMarkerId: 'm1', createdAt: w.start },
            { kind: 'travel', rest: 'none', toMarkerId: 'm1', createdAt: w.start },
        ]);
        m.markerFindMany.mockResolvedValue([{ id: 'm1', name: 'Hold' }]);

        const s = await loadSessionSources('c1', w, startState, 'sess');

        expect(m.characterFindMany).toHaveBeenCalledOnce();
        expect(m.markerFindMany).toHaveBeenCalledOnce();
        expect(s.characterLogs[0].characterName).toBe('Ayla');
        expect(s.travel).toEqual([
            { kind: 'travel', rest: true, placeName: 'Hold', createdAt: w.start },
            { kind: 'travel', rest: false, placeName: 'Hold', createdAt: w.start },
        ]);
        expect(m.travelFindMany.mock.calls[0][0].where.OR).toContainEqual({
            sessionId: 'sess',
        });
    });
});
