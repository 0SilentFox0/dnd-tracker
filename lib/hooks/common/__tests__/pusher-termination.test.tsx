// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    PUSHER_AUTH_ENDPOINT,
    PUSHER_USER_AUTH_ENDPOINT,
} from '@/lib/pusher/channels';

// the real browser build of pusher-js: its handling of close codes is what is under test
vi.mock('pusher-js', async () => ({
    default: (await import('pusher-js/dist/web/pusher.js')).default,
}));

const BATTLE = 'private-battle-b1';

const DM = 'private-battle-dm-b1';

const TERMINATED = 4009;

interface Frame {
    event: string;
    data: { channel?: string };
}

class FakeSocket {
    static all: FakeSocket[] = [];

    onopen?: () => void;
    onmessage?: (message: { data: string }) => void;
    onclose?: (event: { code: number; wasClean: boolean }) => void;
    onerror?: (error: unknown) => void;
    readyState = 1;
    received: Frame[] = [];

    constructor(readonly url: string) {
        FakeSocket.all.push(this);
        setTimeout(() => {
            this.onopen?.();
            this.push('pusher:connection_established', {
                socket_id: `1.${FakeSocket.all.length}`,
                activity_timeout: 120,
            });
        }, 0);
    }

    push(event: string, data: unknown, channel?: string) {
        this.onmessage?.({
            data: JSON.stringify({ event, channel, data: JSON.stringify(data) }),
        });
    }

    send(raw: string) {
        const frame = JSON.parse(raw) as Frame;

        this.received.push(frame);

        if (frame.event === 'pusher:ping') this.push('pusher:pong', {});

        if (frame.event === 'pusher:signin')
            this.push('pusher:signin_success', { user_data: '{"id":"u1"}' });

        if (frame.event === 'pusher:subscribe')
            this.push(
                'pusher_internal:subscription_succeeded',
                {},
                frame.data.channel
            );
    }

    close() {
        this.terminate(1000);
    }

    terminate(code = TERMINATED) {
        this.readyState = 3;
        this.onclose?.({ code, wasClean: true });
    }

    subscribed() {
        return this.received
            .filter((f) => f.event === 'pusher:subscribe')
            .map((f) => f.data.channel)
            .filter((name) => name?.startsWith('private-'));
    }

    signedIn() {
        return this.received.some((f) => f.event === 'pusher:signin');
    }
}

let refused = new Set<string>();

let authorized: string[] = [];

class FakeXhr {
    onreadystatechange?: () => void;
    readyState = 0;
    status = 0;
    responseText = '';
    private endpoint = '';

    open(_method: string, endpoint: string) {
        this.endpoint = endpoint;
    }

    setRequestHeader() {}

    send(body: string) {
        const channel = new URLSearchParams(body).get('channel_name');

        if (this.endpoint === PUSHER_AUTH_ENDPOINT && channel)
            authorized.push(channel);

        this.status = channel && refused.has(channel) ? 403 : 200;
        this.responseText = JSON.stringify(
            this.endpoint === PUSHER_USER_AUTH_ENDPOINT
                ? { auth: 'k:s', user_data: '{"id":"u1"}' }
                : { auth: 'k:s' }
        );
        this.readyState = 4;
        this.onreadystatechange?.();
    }
}

const advance = (ms: number) =>
    act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });

const mount = async () => {
    const calls = {
        battleEvent: vi.fn(),
        battleSubscribed: vi.fn(),
        dmError: vi.fn(),
        reconnected: vi.fn(),
    };

    // the hook keeps the client per module graph, so every test needs a fresh one
    const { usePusherChannel, usePusherConnection } = await import(
        '../usePusherChannel'
    );

    renderHook(() => {
        usePusherChannel(
            BATTLE,
            { 'battle-delta': calls.battleEvent },
            { onSubscribed: calls.battleSubscribed }
        );
        usePusherChannel(DM, {}, { onError: calls.dmError });
        usePusherConnection(() => {}, calls.reconnected);
    });

    await vi.dynamicImportSettled();
    await advance(100);

    return calls;
};

const lastSocket = () => FakeSocket.all[FakeSocket.all.length - 1];

describe('a connection ended by terminateUserConnections', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('WebSocket', FakeSocket);
        vi.stubGlobal('XMLHttpRequest', FakeXhr);
        vi.stubEnv('NEXT_PUBLIC_PUSHER_KEY', 'key');
        vi.stubEnv('NEXT_PUBLIC_PUSHER_WS_HOST', 'ws.test');
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        FakeSocket.all = [];
        refused = new Set();
        authorized = [];
    });

    afterEach(() => {
        cleanup();
        vi.resetModules();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    it('comes back, re-authorizes the allowed channel and drops the refused one', async () => {
        const calls = await mount();

        expect(lastSocket().signedIn()).toBe(true);
        expect(lastSocket().subscribed()).toEqual([BATTLE, DM]);

        refused.add(DM);
        authorized = [];
        lastSocket().terminate();
        await advance(2_000);

        expect(FakeSocket.all).toHaveLength(2);
        expect(lastSocket().signedIn()).toBe(true);
        expect(lastSocket().subscribed()).toEqual([BATTLE]);
        expect(calls.battleSubscribed).toHaveBeenCalledTimes(2);
        expect(calls.reconnected).toHaveBeenCalledTimes(1);

        lastSocket().push('battle-delta', { version: 2 }, BATTLE);
        expect(calls.battleEvent).toHaveBeenCalledExactlyOnceWith({
            version: 2,
        });

        await advance(10 * 60_000);

        expect(FakeSocket.all).toHaveLength(2);
        expect(authorized).toEqual([BATTLE, DM]);
        expect(calls.dmError).toHaveBeenCalledTimes(1);
    });

    it('waits longer each time when the server keeps ending it', async () => {
        await mount();

        for (const wait of [1_000, 2_000, 4_000]) {
            const before = FakeSocket.all.length;

            lastSocket().terminate();
            await advance(wait - 100);
            expect(FakeSocket.all).toHaveLength(before);
            await advance(200);
            expect(FakeSocket.all).toHaveLength(before + 1);
        }
    });

    it('does not fight other permanent refusals', async () => {
        await mount();

        lastSocket().terminate(4001);
        await advance(10 * 60_000);

        expect(FakeSocket.all).toHaveLength(1);
    });
});
