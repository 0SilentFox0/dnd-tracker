import { after } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const terminate = vi.hoisted(() => vi.fn());

const error = vi.hoisted(() => vi.fn());

const afterCallbacks = vi.hoisted(() => [] as Array<() => unknown>);

vi.mock('next/server', () => ({
    after: vi.fn((cb: () => unknown) => afterCallbacks.push(cb)),
}));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { terminateUserConnections: terminate },
}));
vi.mock('@/lib/utils/common/logger', () => ({ logger: { error } }));

import { terminateUserSockets } from '../terminate-user';

const flush = () => Promise.all(afterCallbacks.splice(0).map((cb) => cb()));

describe('terminateUserSockets', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        afterCallbacks.length = 0;
        terminate.mockResolvedValue({});
    });

    it('waits for the response before calling Pusher', async () => {
        terminateUserSockets('u1', { action: 'remove member' });

        expect(terminate).not.toHaveBeenCalled();

        await flush();

        expect(terminate).toHaveBeenCalledExactlyOnceWith('u1');
    });

    it('works outside a request scope', async () => {
        vi.mocked(after).mockImplementationOnce(() => {
            throw new Error('outside request');
        });

        terminateUserSockets('u1', { action: 'remove member' });
        await vi.waitFor(() => expect(terminate).toHaveBeenCalledWith('u1'));
    });

    it.each([
        ['rejects', () => Promise.reject(new Error('down'))],
        [
            'throws',
            () => {
                throw new Error('Invalid user id');
            },
        ],
    ])('only logs when Pusher %s', async (_name, fail) => {
        terminate.mockImplementation(fail);
        terminateUserSockets('u1', { action: 'remove member' });

        await expect(flush()).resolves.toBeDefined();
        expect(error).toHaveBeenCalledTimes(1);
    });
});
