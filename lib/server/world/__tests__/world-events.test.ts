import { beforeEach, describe, expect, it, vi } from 'vitest';

const trigger = vi.hoisted(() =>
    vi.fn(async (..._args: unknown[]) => undefined)
);

const afterCallbacks = vi.hoisted(() => [] as Array<() => unknown>);

vi.mock('next/server', () => ({
    after: (cb: () => unknown) => afterCallbacks.push(cb),
}));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: { trigger } }));
vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/server/world/map/scene', () => ({
    readMembers: async () => [
        { userId: 'dm', role: 'dm' },
        { userId: 'p1', role: 'player' },
    ],
    isDM: (m: { role: string }) => m.role === 'dm',
    knowsMap: vi.fn(),
    readScenes: vi.fn(),
    snapshotViews: vi.fn(),
    viewOf: vi.fn(),
}));

import { publishWorldChanged } from '../world-events';

const flush = () => Promise.all(afterCallbacks.splice(0).map((cb) => cb()));

const eventsOf = (channel: string) =>
    trigger.mock.calls.flatMap(([name, , event]) =>
        name === channel ? [event as { seq: number }] : []
    );

describe('publishWorldChanged', () => {
    beforeEach(() => vi.clearAllMocks());

    it('лише після відповіді; у канал показу — без карти і з позначкою targeted', async () => {
        publishWorldChanged('c1', 'm1', { kind: 'session' });

        expect(trigger).not.toHaveBeenCalled();

        await flush();

        expect(eventsOf('private-show-c1')).toEqual([
            {
                campaignId: 'c1',
                mapId: null,
                seq: expect.any(Number),
                targeted: true,
            },
        ]);
        expect(eventsOf('private-notify-p1')).toEqual([
            { campaignId: 'c1', seq: expect.any(Number), journal: true },
        ]);
    });

    it('без опису зміни всі перечитують усе, карта не називається', async () => {
        publishWorldChanged('c1', 'm1');
        await flush();

        for (const user of ['dm', 'p1'])
            expect(eventsOf(`private-notify-${user}`)).toEqual([
                {
                    campaignId: 'c1',
                    seq: expect.any(Number),
                    view: { mapId: null },
                    journal: true,
                },
            ]);
    });

    it('seq строго зростає навіть у межах однієї мілісекунди', async () => {
        publishWorldChanged('c1', null, { kind: 'session' });
        publishWorldChanged('c1', null, { kind: 'session' });
        await flush();

        const [a, b] = eventsOf('private-notify-p1');

        expect(b.seq).toBeGreaterThan(a.seq);
    });
});
