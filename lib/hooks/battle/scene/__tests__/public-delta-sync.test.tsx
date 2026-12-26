// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { getBattle, getBattleVersion } from '@/lib/api/battles';
import { ParticipantSide } from '@/lib/constants/battle';
import { usePusherBattleSync } from '@/lib/hooks/battle/scene/sync/usePusherBattleSync';
import { battleKeys, useBattle } from '@/lib/hooks/battles';
import { PROJECTED_REFETCH_DEBOUNCE_MS } from '@/lib/hooks/battles/useSceneRefetch';
import { writeBattleDelta } from '@/lib/hooks/battles/write-battle-delta';
import { battleChannelName } from '@/lib/pusher/channels';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    redactDeltaForPlayers,
    toBattleResponse,
    viewerOf,
} from '@/lib/utils/battle/pipeline/battle-response';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import { fogContextOf } from '@/lib/utils/battle/pipeline/fog-filter';
import { buildPusherMessages } from '@/lib/utils/battle/pipeline/pusher-messages';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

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

const ME = 'user-1';

const { scene, meta: baseMeta } = context();

// a wide fogged map: whoever stands far from every hero has no position on the wire
const meta = {
    ...baseMeta,
    map: { cols: 20, rows: 5, background: null, opacity: 1 },
    mapState: {
        removedEdges: [],
        doors: {},
        fog: { mode: 'vision' as const, revealed: [], visionRadius: 3 },
    },
};

const wire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const sceneAt = (version: number) => ({ ...scene, version });

interface Frame {
    order: BattleParticipant[];
    pending?: BattleParticipant[];
}

const getAnswer = (version: number, { order, pending = [] }: Frame) =>
    wire(
        toBattleResponse(
            { meta },
            sceneAt(version),
            order,
            pending,
            { mode: 'full', entries: [] },
            { isDM: false, userId: ME }
        )
    );

/** What the server sends for one mutation: the shared channel and the reply to `ME`. */
function step(version: number, before: Frame, after: Frame) {
    const all = [...before.order, ...(before.pending ?? [])];

    const stored = [...after.order, ...(after.pending ?? [])].filter(
        (p) => !all.includes(p)
    );

    const statblockOf = (id: string) =>
        all.find((p) => p.basicInfo.id === id)?.battleData.resolvedAbilities;

    const delta = buildClientDelta({
        before: {
            scene: sceneAt(version - 1),
            meta,
            participants: before.order,
            pending: before.pending ?? [],
        },
        after: sceneAt(version),
        participants: after.order,
        pending: after.pending ?? [],
        stored,
        fullIds: stored
            .filter(
                (p) =>
                    p.battleData.resolvedAbilities !==
                    statblockOf(p.basicInfo.id)
            )
            .map((p) => p.basicInfo.id),
        log: [],
    });

    const fog = {
        before: fogContextOf(meta),
        after: fogContextOf(meta),
        beforeParticipants: before.order,
    };

    const shared = buildPusherMessages({
        before: sceneAt(version - 1),
        after: sceneAt(version),
        participants: after.order,
        rules: meta.rules,
        pending: after.pending,
        delta,
        fog,
    }).find((m) => m.channel === battleChannelName('b1'))
        ?.payload as ClientBattleDelta;

    const reply = redactDeltaForPlayers(
        delta,
        after.order,
        meta.rules,
        viewerOf({ userId: ME }, after.order),
        fog
    ).delta;

    return { shared: wire(shared), reply: wire(reply) };
}

function mount(initial: BattleScene, isDM = false) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const key = battleKeys.scene('c1', 'b1');

    client.setQueryData(key, initial);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const view = renderHook(
        ({ battleId }: { battleId: string }) => {
            usePusherBattleSync('c1', battleId, ME, vi.fn(), isDM);

            return useBattle('c1', battleId, { pausePolling: true }).data;
        },
        { wrapper, initialProps: { battleId: 'b1' } }
    );

    return {
        ...view,
        cached: () => client.getQueryData<BattleScene>(key),
        answer: (delta: ClientBattleDelta) =>
            act(() => writeBattleDelta(client, key, delta)),
    };
}

const receive = (payload: unknown) =>
    act(async () =>
        channels.get(battleChannelName('b1'))?.['battle-delta']?.(payload)
    );

const wait = (ms = PROJECTED_REFETCH_DEBOUNCE_MS) =>
    act(() => vi.advanceTimersByTimeAsync(ms));

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 2 } },
});

const own = (
    p: BattleParticipant,
    over: Partial<BattleParticipant['basicInfo']>
) => ({ ...p, basicInfo: { ...p.basicInfo, ...over } }) as BattleParticipant;

const hurt = (p: BattleParticipant, currentHp: number): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp },
});

const poisoned = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            {
                id: 'e1',
                name: 'Poison',
                type: 'debuff',
                duration: 2,
                effects: [],
                concealed: true,
            } as never,
        ],
    },
});

const hero = at(participant('hero', { controlledBy: ME }), 1);

const mate = at(participant('mate', { controlledBy: 'user-2' }), 2);

const enemy = { side: ParticipantSide.ENEMY, controlledBy: 'dm' };

const near = at(participant('near', enemy), 3);

const far = at(participant('far', enemy), 15);

const guard = at(participant('guard', { controlledBy: 'dm' }), 4);

const summon = at(participant('summon', { controlledBy: ME }), 2);

const seer = grantPassive({ ...hero, battleData: { ...hero.battleData } }, [
    { kind: 'flag', flag: 'seeEnemyHp' },
] as never);

const charmed = own(hero, { side: ParticipantSide.ENEMY });

beforeEach(() => {
    vi.useFakeTimers();
    channels.clear();
    vi.mocked(getBattle).mockReset();
    vi.mocked(getBattleVersion).mockReset();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('a public delta projected for players (S4-1)', () => {
    const party = [hero, mate, guard, near, far];

    const hit = hurt(near, 5);

    it.each<[string, Frame, Frame]>([
        [
            'own ally is hit and gets a concealed effect',
            { order: party },
            { order: [hurt(poisoned(hero), 3), mate, guard, hit, far] },
        ],
        [
            'own ally loses an optional field',
            {
                order: [
                    {
                        ...hero,
                        battleData: { ...hero.battleData, movementUsed: 2 },
                    },
                    near,
                ],
            },
            { order: [hero, hit] },
        ],
        [
            'an enemy is lost in the fog together with a patch of the own ally',
            { order: party },
            { order: [hurt(hero, 3), mate, guard, at(hit, 14), far] },
        ],
        [
            'own ally summon joins',
            { order: party },
            { order: [hero, summon, mate, guard, hit, far] },
        ],
        [
            'own ally summon waits for the next round',
            { order: party },
            { order: [hero, mate, guard, hit, far], pending: [summon] },
        ],
        [
            'own ally summon is removed',
            { order: [hero, summon, near] },
            { order: [hero, hit] },
        ],
        [
            'an ally unit is handed to the viewer',
            { order: party },
            { order: [hero, mate, own(guard, { controlledBy: ME }), hit, far] },
        ],
        [
            'an ally unit is taken from the viewer',
            { order: [hero, own(guard, { controlledBy: ME }), near] },
            { order: [hero, guard, hit] },
        ],
        [
            'a teammate is charmed',
            { order: party },
            {
                order: [
                    hurt(hero, 3),
                    own(mate, { side: ParticipantSide.ENEMY }),
                    guard,
                    hit,
                    far,
                ],
            },
        ],
    ])('%s: applied, equal to a GET', async (_name, before, after) => {
        const { cached } = mount(getAnswer(2, before));

        const { shared } = step(3, before, after);

        expect(shared.redacted).toBe(true);
        await receive(shared);
        await wait();

        const expected = getAnswer(3, after);

        expect(getBattle).not.toHaveBeenCalled();
        expect(cached()?.version).toBe(3);
        expect(cached()?.initiativeOrder).toEqual(expected.initiativeOrder);
        expect(cached()?.pendingSummons).toEqual(expected.pendingSummons);
    });

    it.each<[string, Frame, Frame]>([
        [
            'the own hero is charmed by this delta',
            { order: party },
            { order: [charmed, mate, guard, hit, far] },
        ],
        [
            'the own hero already fights for the enemy',
            { order: [charmed, mate, near] },
            { order: [hurt(charmed, 3), mate, hit] },
        ],
        [
            'the own hero comes back to the allies',
            { order: [charmed, mate, near] },
            { order: [hero, mate, hit] },
        ],
        [
            'an enemy unit is handed to the viewer',
            { order: party },
            {
                order: [
                    hero,
                    mate,
                    guard,
                    own(near, { controlledBy: ME }),
                    far,
                ],
            },
        ],
        [
            'an enemy summon of the viewer waits for the next round',
            { order: party },
            {
                order: [hero, mate, guard, hit, far],
                pending: [own(summon, { side: ParticipantSide.ENEMY })],
            },
        ],
        [
            'the own hero starts to see enemy health',
            { order: party },
            { order: [seer, mate, guard, hit, far] },
        ],
        [
            'the last own participant without that sight leaves',
            { order: [seer, summon, near] },
            { order: [seer, hit] },
        ],
        [
            'the own hero sees enemy health',
            { order: [seer, near] },
            { order: [seer, hit] },
        ],
    ])('%s: one GET', async (_name, before, after) => {
        const { cached } = mount(getAnswer(2, before));

        const expected = getAnswer(3, after);

        vi.mocked(getBattle).mockResolvedValue(expected);
        await receive(step(3, before, after).shared);
        await wait();

        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(getBattleVersion).not.toHaveBeenCalled();
        expect(cached()?.initiativeOrder).toEqual(expected.initiativeOrder);
    });
});

describe('the deferred GET (S4-11)', () => {
    const frames: Frame[] = [20, 15, 10, 5].map((hp, i) => ({
        order: [hurt(charmed, hp), hurt(near, hp - i)],
    }));

    const steps = [3, 4, 5].map((version, i) =>
        step(version, frames[i], frames[i + 1])
    );

    const start = getAnswer(2, frames[0]);

    it('Pusher ahead of the own HTTP answer: the answer is enough', async () => {
        const { answer, cached } = mount(start);

        await receive(steps[0].shared);
        await wait(PROJECTED_REFETCH_DEBOUNCE_MS - 1);
        await answer(steps[0].reply);
        await wait(10 * PROJECTED_REFETCH_DEBOUNCE_MS);

        expect(getBattle).not.toHaveBeenCalled();
        expect(cached()?.initiativeOrder).toEqual(
            getAnswer(3, frames[1]).initiativeOrder
        );
    });

    it('two signals in a row, both answered: no GET; only the first answered: one GET', async () => {
        const both = mount(start);

        await receive(steps[0].shared);
        await receive(steps[1].shared);
        await both.answer(steps[0].reply);
        await both.answer(steps[1].reply);
        await wait();
        expect(getBattle).not.toHaveBeenCalled();
        both.unmount();

        const first = mount(start);

        vi.mocked(getBattle).mockResolvedValue(getAnswer(4, frames[2]));
        await receive(steps[0].shared);
        await receive(steps[1].shared);
        await first.answer(steps[0].reply);
        await wait();
        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(first.cached()?.version).toBe(4);
    });

    it('a gap of versions while a GET is waiting joins it', async () => {
        const { answer, cached } = mount(start);

        vi.mocked(getBattle).mockResolvedValue(getAnswer(5, frames[3]));
        await receive(steps[0].shared);
        await answer(steps[0].reply);

        const { redacted: _redacted, ...plain } = steps[2].shared;

        await receive(plain);
        expect(getBattle).not.toHaveBeenCalled();
        await wait();

        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(cached()?.version).toBe(5);
        await wait(10 * PROJECTED_REFETCH_DEBOUNCE_MS);
        expect(getBattle).toHaveBeenCalledTimes(1);
    });

    it('a GET already in flight is waited for, not repeated', async () => {
        const { cached } = mount(start);

        let release: (value: BattleScene) => void = () => {};

        vi.mocked(getBattle).mockImplementation(
            () => new Promise((resolve) => (release = resolve))
        );
        await receive({ battleId: 'b1', version: 3, refetch: true });
        await receive(steps[1].shared);
        await wait(3 * PROJECTED_REFETCH_DEBOUNCE_MS);
        expect(getBattle).toHaveBeenCalledTimes(1);

        release(getAnswer(4, frames[2]));
        await wait(10 * PROJECTED_REFETCH_DEBOUNCE_MS);
        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(cached()?.version).toBe(4);
    });

    it('stats that this delta opens come only from a GET, even after the own answer', async () => {
        const before = { order: [hero, near, far] };

        const after = { order: [seer, near, far] };

        const { answer, cached } = mount(getAnswer(2, before));

        const { shared, reply } = step(3, before, {
            order: [seer, hurt(near, 5), far],
        });

        vi.mocked(getBattle).mockResolvedValue(getAnswer(3, after));
        await receive(shared);
        await answer(reply);
        await wait();

        expect(getBattle).toHaveBeenCalledTimes(1);
        expect(cached()?.initiativeOrder[2].combatStats.armorClass).toBe(
            far.combatStats.armorClass
        );
    });

    it.each([
        ['this player', [ME], 1],
        ['somebody else', ['user-2'], 0],
    ])(
        'a frame that names %s as short of a secret of their own',
        async (_, personal, gets) => {
            const before = { order: [hero, near] };

            const after = { order: [hero, hurt(near, 5)] };

            const { cached, unmount } = mount(getAnswer(2, before));

            const { shared, reply } = step(3, before, after);

            vi.mocked(getBattle).mockResolvedValue(getAnswer(3, after));
            await receive({ ...shared, redacted: true, personal });
            await wait();
            expect(getBattle).toHaveBeenCalledTimes(gets);
            expect(cached()?.version).toBe(3);
            unmount();

            vi.mocked(getBattle).mockClear();

            const asked = mount(getAnswer(2, before));

            await receive({ ...shared, redacted: true, personal });
            await asked.answer(reply);
            await wait();
            expect(getBattle).not.toHaveBeenCalled();
        }
    );

    it('unmount and a change of battle cancel it', async () => {
        const gone = mount(start);

        await receive(steps[0].shared);
        gone.unmount();
        await wait();

        const moved = mount(start);

        vi.mocked(getBattle).mockResolvedValue({ ...start, id: 'b2' });
        await receive(steps[0].shared);
        moved.rerender({ battleId: 'b2' });
        await wait();

        expect(
            vi.mocked(getBattle).mock.calls.filter(([, id]) => id === 'b1')
        ).toHaveLength(0);
    });

    it('a DM whose channel is not ready takes the own answer', async () => {
        const { answer, cached } = mount({ ...start, isDM: true }, true);

        await receive(steps[0].shared);
        await answer(steps[0].reply);
        await wait();

        expect(getBattle).not.toHaveBeenCalled();
        expect(cached()?.version).toBe(3);
    });
});
