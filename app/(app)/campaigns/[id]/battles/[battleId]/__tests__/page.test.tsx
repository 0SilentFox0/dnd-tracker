import { isValidElement, type ReactElement } from 'react';
import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { uiLayoutKeys } from '@/lib/hooks/battle-interface/keys';
import { battleQueryKey } from '@/lib/hooks/battles/keys';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';

const readBattleScene = vi.hoisted(() => vi.fn());

const getSessionUserId = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/battles/read/battle', () => ({ readBattleScene }));
vi.mock('@/lib/auth', () => ({ getSessionUserId }));

const member = vi.hoisted(() => ({
    isDM: false,
    campaign: { uiLayout: null, uiVersion: 3 },
}));

vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignMember: vi.fn(async () => member),
}));

const getMap = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/battle-maps/library-service', () => ({ getMap }));
vi.mock('@/lib/server/battle-maps/player-tiles', () => ({
    getSceneTiles: vi.fn(async () => ({ version: 1, chunks: {} })),
}));
vi.mock('@/lib/server/battles/demo-encounter', () => ({
    buildDemoEncounter: vi.fn(async () => []),
}));
vi.mock('../page-client', () => ({ BattlePageClient: () => null }));

import BattlePage from '../page';

const params = Promise.resolve({ id: 'c1', battleId: 'b1' });

describe('BattlePage (server)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getSessionUserId.mockResolvedValue('u1');
        member.isDM = false;
    });

    it.each([
        ['reveal', false, false],
        ['reveal', true, true],
        ['vision', false, true],
    ])('fog "%s", DM %s: the walls of the library are in the page: %s', async (mode, isDM, told) => {
        member.isDM = isDM;
        getMap.mockResolvedValue({ campaignId: 'c1', walls: ['7:7:e'], bars: [] });
        readBattleScene.mockResolvedValue(
            NextResponse.json({
                id: 'b1',
                version: 4,
                isDM,
                mapRef: { mapId: 'm1', version: 1 },
                map: { cols: 9, rows: 9 },
                mapState: { fog: { mode, revealed: [], visionRadius: 8 } },
            })
        );

        const page = JSON.stringify(await BattlePage({ params }));

        expect(page.includes('7:7:e')).toBe(told);
        expect(page).toContain('chunks');
    });

    it('кладе в кеш ту саму сцену, що віддає GET, під ключем useBattle', async () => {
        const scene = { id: 'b1', version: 4, name: 'Засідка' };

        readBattleScene.mockResolvedValue(NextResponse.json(scene));

        const layout = (await BattlePage({ params })) as ReactElement<{
            queryKey: unknown;
            data: unknown;
            children: ReactElement<{
                queryKey: unknown;
                data: unknown;
                children: ReactElement<{ userId: string | null }>;
            }>;
        }>;

        expect(layout.props.queryKey).toEqual(uiLayoutKeys.view('c1'));
        expect(layout.props.data).toEqual({ version: 3, layout: null });

        const el = layout.props.children;

        expect(readBattleScene).toHaveBeenCalledWith({
            id: 'c1',
            battleId: 'b1',
        });
        expect(el.type).toBe(PrefetchedQuery);
        expect(el.props.queryKey).toEqual(battleQueryKey('c1', 'b1'));
        expect(el.props.data).toEqual(scene);

        const guard = el.props.children;

        const client = isValidElement<{ children: unknown }>(guard)
            ? guard.props.children
            : null;

        expect(
            isValidElement<{ userId: string }>(client) && client.props.userId
        ).toBe('u1');
    });

    it('помилка доступу — без даних, клієнт покаже свій стан як раніше', async () => {
        readBattleScene.mockResolvedValue(
            NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        );

        const el = (await BattlePage({ params })) as ReactElement<{
            children: ReactElement<{ data: unknown }>;
        }>;

        expect(el.props.children.props.data).toBeNull();
    });
});
