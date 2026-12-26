import { describe, expect, it, vi } from 'vitest';

import { loadBattle } from '../load-battle';

import type { BattleDb } from '@/lib/utils/battle/store/types';

function fakeDb(members = [{ userId: 'dm', role: 'dm' }]) {
    const findFirst = vi.fn(async () => ({
        id: 'b1',
        campaignId: 'c1',
        name: 'Бій',
        description: null,
        status: 'active',
        currentRound: 1,
        currentTurnIndex: 0,
        version: 1,
        eventSeq: 0,
        audio: null,
        startedAt: null,
        completedAt: null,
        createdAt: new Date(0),
        participants: [],
        battleParticipants: [],
        campaign: { friendlyFire: false, members },
    }));

    return {
        battleScene: { findFirst },
        battleParticipant: { findMany: vi.fn(async () => []) },
        $queryRaw: vi.fn(async () => [
            {
                rulesHash: 'rules',
                rulesJson: JSON.stringify({ system: { key: 'homm' } }),
            },
        ]),
    } as unknown as BattleDb;
}

describe('loadBattle: who is a DM', () => {
    const members = [
        { userId: 'dm', role: 'dm' },
        { userId: 'co-dm', role: 'dm' },
        { userId: 'u1', role: 'player' },
    ];

    it.each([
        ['dm', true, true],
        ['co-dm', true, true],
        ['u1', false, true],
        ['stranger', false, false],
    ])('%s: a DM %s, a member %s', async (userId, isDM, isMember) => {
        const db = fakeDb(members);

        const loaded = await loadBattle(db, {
            battleId: 'b1',
            campaignId: 'c1',
            userId,
        });

        expect(loaded).toMatchObject({ isDM, isMember });
        expect(loaded?.meta.dmUserIds).toEqual(['dm', 'co-dm']);
    });
});
