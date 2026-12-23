// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type PusherHandlers, usePusherChannel } from '../usePusherChannel';

type Listener = (data: unknown) => void;

function createChannel() {
    const listeners = new Map<string, Set<Listener>>();

    return {
        subscribed: false,
        bind: (event: string, fn: Listener) => {
            listeners.set(event, (listeners.get(event) ?? new Set()).add(fn));
        },
        unbind: (event: string, fn: Listener) => {
            listeners.get(event)?.delete(fn);
        },
        emit: (event: string, data?: unknown) => {
            for (const fn of [...(listeners.get(event) ?? [])]) fn(data);
        },
    };
}

// like pusher-js: one channel object per name until unsubscribe removes it
function createPusher() {
    const channels = new Map<string, ReturnType<typeof createChannel>>();

    return {
        channels,
        subscribe: vi.fn((name: string) => {
            const channel = channels.get(name) ?? createChannel();

            channels.set(name, channel);

            return channel;
        }),
        unsubscribe: vi.fn((name: string) => {
            channels.delete(name);
        }),
    };
}

const state = vi.hoisted(() => ({ pusher: null as unknown }));

vi.mock('@/lib/pusher/client', () => ({
    getPusherClient: () => state.pusher,
}));

const NAME = 'private-notify-u1';

let pusher: ReturnType<typeof createPusher>;

const join = async (
    handlers: PusherHandlers = {},
    onSubscribed?: () => void,
    name = NAME
) => {
    const hook = renderHook(() =>
        usePusherChannel(name, handlers, { onSubscribed })
    );

    await act(async () => {
        await vi.dynamicImportSettled();
    });

    return hook;
};

const confirmSubscription = () => {
    const channel = pusher.channels.get(NAME);

    if (!channel) throw new Error('no channel');

    channel.subscribed = true;
    channel.emit('pusher:subscription_succeeded');
};

describe('usePusherChannel', () => {
    beforeEach(() => {
        vi.stubEnv('NEXT_PUBLIC_PUSHER_KEY', 'key');
        pusher = createPusher();
        state.pusher = pusher;
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllEnvs();
    });

    it('keeps the channel for the remaining subscriber', async () => {
        const stays = vi.fn();

        const leaves = vi.fn();

        await join({ ping: stays });

        const second = await join({ ping: leaves });

        second.unmount();

        expect(pusher.unsubscribe).not.toHaveBeenCalled();

        pusher.channels.get(NAME)?.emit('ping', 1);

        expect(stays).toHaveBeenCalledExactlyOnceWith(1);
        expect(leaves).not.toHaveBeenCalled();
    });

    it('unsubscribes once when the last subscriber leaves', async () => {
        const first = await join();

        const second = await join();

        first.unmount();
        second.unmount();

        expect(pusher.unsubscribe).toHaveBeenCalledExactlyOnceWith(NAME);
    });

    it('counts each channel name separately', async () => {
        await join();

        const other = await join({}, undefined, 'private-user-u1');

        other.unmount();

        expect(pusher.unsubscribe).toHaveBeenCalledExactlyOnceWith(
            'private-user-u1'
        );
    });

    it('subscribes again after a full leave', async () => {
        const handler = vi.fn();

        (await join()).unmount();

        const again = await join({ ping: handler });

        expect(pusher.subscribe).toHaveBeenCalledTimes(2);

        pusher.channels.get(NAME)?.emit('ping', 2);

        expect(handler).toHaveBeenCalledExactlyOnceWith(2);

        again.unmount();

        expect(pusher.unsubscribe).toHaveBeenCalledTimes(2);
    });

    it('calls onSubscribed for a subscriber that joins a subscribed channel', async () => {
        const early = vi.fn();

        const late = vi.fn();

        await join({}, early);

        expect(early).not.toHaveBeenCalled();

        confirmSubscription();

        await join({}, late);

        expect(early).toHaveBeenCalledTimes(1);
        expect(late).toHaveBeenCalledTimes(1);
    });
});
