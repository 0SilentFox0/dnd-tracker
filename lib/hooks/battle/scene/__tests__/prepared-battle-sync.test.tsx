// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { getBattle, getBattleVersion } from '@/lib/api/battles';
import { usePusherBattleSync } from '@/lib/hooks/battle/scene/sync/usePusherBattleSync';
import { battleKeys, useBattle } from '@/lib/hooks/battles';
import { battleChannelName, battleDmChannelName } from '@/lib/pusher/channels';
import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { audioState } from '@/lib/utils/audio/__tests__/fixtures';
import { toBattleResponse } from '@/lib/utils/battle/pipeline/battle-response';
import { buildPusherMessages } from '@/lib/utils/battle/pipeline/pusher-messages';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene, ClientBattleDelta } from '@/types/api';

type Handlers = Record<string, (data: unknown) => void>;

const channels = vi.hoisted(() => new Map<string, Handlers>());

vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<typeof import('@/lib/api/battles')>()),
    getBattle: vi.fn(),
    getBattleVersion: vi.fn(),
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    usePusherConnection: vi.fn(),
    usePusherChannel: (name: string | null, handlers: Handlers) => {
        if (name) channels.set(name, handlers);
    },
}));

const { scene, meta } = context();

const fullMeta = {
    ...meta,
    description: 'Ambush',
    map: { cols: 4, rows: 4, background: null, opacity: 1 },
};

const at = (status: 'prepared' | 'active', version: number) => ({
    ...scene,
    status,
    version,
});

const response = (status: 'prepared' | 'active', version: number) =>
    toBattleResponse(
        { meta: fullMeta },
        at(status, version),
        status === 'active' ? [hero, goblin] : [],
        [],
        {
            mode: 'full',
            entries:
                status === 'active'
                    ? [{ actionIndex: 1, resultText: 'hit' } as never]
                    : [],
        },
        { isDM: false, userId: 'user-1' }
    );

const publicPayload = (
    from: 'prepared' | 'active',
    to: 'prepared' | 'active',
    version: number
) =>
    buildPusherMessages({
        before: at(from, version - 1),
        after: at(to, version),
        participants: [hero, goblin],
        rules: DEFAULT_RULES,
        delta: {
            battleId: 'b1',
            version,
            scene: { status: to, round: 1, turnIndex: 0, pendingChoice: null },
            upserted: [hero, goblin],
            removed: [],
            order: ['hero', 'gob'],
            log: [],
        } as ClientBattleDelta,
    }).find((m) => m.channel === battleChannelName('b1'))?.payload;

function mount(initial: BattleScene | undefined, isDM = false) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    if (initial) client.setQueryData(battleKeys.scene('c1', 'b1'), initial);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const view = renderHook(
        () => {
            usePusherBattleSync('c1', 'b1', 'user-1', vi.fn(), isDM);

            return useBattle('c1', 'b1', { pausePolling: true }).data;
        },
        { wrapper }
    );

    return { client, view };
}

const receive = (channel: string, event: string, data: unknown) =>
    act(() => channels.get(channel)?.[event]?.(data));

describe('a player across the prepared boundary', () => {
    beforeEach(() => {
        channels.clear();
        vi.mocked(getBattle).mockReset();
        vi.mocked(getBattleVersion).mockReset();
    });

    afterEach(cleanup);

    it('start: the stub is replaced by the full scene', async () => {
        const { view } = mount(response('prepared', 2));

        expect(view.result.current).not.toHaveProperty('map');
        vi.mocked(getBattle).mockResolvedValue(response('active', 3));

        receive(
            battleChannelName('b1'),
            'battle-delta',
            publicPayload('prepared', 'active', 3)
        );

        await waitFor(() =>
            expect(view.result.current).toMatchObject({
                status: 'active',
                version: 3,
                description: 'Ambush',
                map: { cols: 4 },
            })
        );
        expect(view.result.current?.initiativeOrder).toHaveLength(2);
        expect(getBattle).toHaveBeenCalledTimes(1);
    });

    it('reset: nothing of the played battle stays in the cached scene', async () => {
        const stub = response('prepared', 4);

        const { view } = mount({
            ...response('active', 3),
            knowledge: {},
        });

        vi.mocked(getBattle).mockResolvedValue(stub);

        receive(
            battleChannelName('b1'),
            'battle-delta',
            publicPayload('active', 'prepared', 4)
        );

        await waitFor(() => expect(view.result.current?.version).toBe(4));

        // only the campaign setting outlives the reset, it says nothing about the battle
        expect(view.result.current).toEqual({
            ...stub,
            campaign: { id: 'c1', friendlyFire: false },
        });
    });

    it('an edit while waiting costs no request', async () => {
        const { view } = mount(response('prepared', 2));

        receive(
            battleChannelName('b1'),
            'battle-delta',
            publicPayload('prepared', 'prepared', 3)
        );

        await waitFor(() => expect(view.result.current?.version).toBe(3));
        expect(view.result.current?.initiativeOrder).toEqual([]);
        expect(getBattle).not.toHaveBeenCalled();
    });

    it('the DM takes the music of a prepared battle from the DM channel', () => {
        const { client } = mount(response('prepared', 2), true);

        const audio = audioState({ seq: 3 });

        receive(battleDmChannelName('b1'), 'battle-audio', {
            battleId: 'b1',
            audio,
        });

        expect(client.getQueryData(battleKeys.audio('c1', 'b1'))).toMatchObject(
            { audio }
        );
    });
});
