import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authenticateUser, getSessionUserId } = vi.hoisted(() => ({
    authenticateUser: vi.fn(),
    getSessionUserId: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getSessionUserId }));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: { authenticateUser } }));

import { POST } from '../route';

const post = (body: string) =>
    POST(
        new Request('http://localhost/api/pusher/user-auth', {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body,
        })
    );

describe('POST /api/pusher/user-auth', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getSessionUserId.mockResolvedValue('u1');
        authenticateUser.mockReturnValue({ auth: 'k:sig', user_data: '{}' });
    });

    it('signs the socket for the session user, not for one named by the client', async () => {
        const res = await post('socket_id=1.2&user_id=someone-else');

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ auth: 'k:sig', user_data: '{}' });
        expect(authenticateUser).toHaveBeenCalledExactlyOnceWith('1.2', {
            id: 'u1',
        });
    });

    it('answers 401 without a session', async () => {
        getSessionUserId.mockResolvedValue(null);

        expect((await post('socket_id=1.2')).status).toBe(401);
        expect(authenticateUser).not.toHaveBeenCalled();
    });

    it('answers 400 without a socket id', async () => {
        expect((await post('')).status).toBe(400);
        expect(authenticateUser).not.toHaveBeenCalled();
    });
});
