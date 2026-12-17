import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    addGrant: vi.fn(),
    toJwt: vi.fn(),
    tokenArgs: vi.fn(),
    deleteRoom: vi.fn(),
    createRoom: vi.fn(),
    listParticipants: vi.fn(),
    removeParticipant: vi.fn(),
    clientArgs: vi.fn(),
    warn: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('livekit-server-sdk', () => ({
    TrackSource: {
        MICROPHONE: 'microphone',
        CAMERA: 'camera',
        SCREEN_SHARE: 'screen_share',
    },
    AccessToken: class {
        constructor(...args: unknown[]) {
            m.tokenArgs(...args);
        }
        addGrant = m.addGrant;
        toJwt = m.toJwt;
    },
    RoomServiceClient: class {
        constructor(...args: unknown[]) {
            m.clientArgs(...args);
        }
        deleteRoom = m.deleteRoom;
        createRoom = m.createRoom;
        listParticipants = m.listParticipants;
        removeParticipant = m.removeParticipant;
    },
}));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: m.warn, error: vi.fn(), info: vi.fn() },
}));

import {
    callPresence,
    callRoomName,
    closeCallRoom,
    createCallToken,
    ensureCallRoom,
    isCallConfigured,
    removeParticipant,
} from '../livekit';

const SECRET = 'super-secret-value';

const input = { sessionId: 's1', userId: 'u1', name: 'Ann', isDM: false };

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LIVEKIT_URL', 'wss://proj.livekit.cloud');
    vi.stubEnv('LIVEKIT_API_KEY', 'key');
    vi.stubEnv('LIVEKIT_API_SECRET', SECRET);
    m.toJwt.mockResolvedValue('jwt');
    m.deleteRoom.mockResolvedValue(undefined);
    m.createRoom.mockResolvedValue({});
});

describe('isCallConfigured', () => {
    it('needs all three variables', () => {
        expect(isCallConfigured()).toBe(true);
        vi.stubEnv('LIVEKIT_API_SECRET', '');
        expect(isCallConfigured()).toBe(false);
    });
});

describe('createCallToken', () => {
    it('hero gets the microphone only, never data or screen share', async () => {
        expect(await createCallToken({ ...input, video: false })).toEqual({
            token: 'jwt',
            url: 'wss://proj.livekit.cloud',
        });

        const grant = m.addGrant.mock.calls[0][0];

        expect(grant.canPublishSources).toEqual(['microphone']);
        expect(grant.canPublishData).toBe(false);
        expect(grant.room).toBe(callRoomName('s1'));
        expect(grant.room).toBe('session-s1');
        expect(grant.roomJoin).toBe(true);
    });

    it('legend gets microphone and camera, never screen_share', async () => {
        await createCallToken({ ...input, isDM: true, video: true });

        expect(m.addGrant.mock.calls[0][0].canPublishSources).toEqual([
            'microphone',
            'camera',
        ]);
        expect(m.addGrant.mock.calls[0][0].canPublishSources).not.toContain(
            'screen_share'
        );
    });

    it('uses the user id as identity, a 5m ttl and the role as metadata', async () => {
        await createCallToken({ ...input, isDM: true, video: false });

        expect(m.tokenArgs).toHaveBeenCalledWith('key', SECRET, {
            identity: 'u1',
            name: 'Ann',
            ttl: '5m',
            metadata: JSON.stringify({ role: 'dm' }),
        });
    });
});

describe('ensureCallRoom', () => {
    it('creates the session room with an empty timeout', async () => {
        expect(await ensureCallRoom('s1')).toBe(true);
        expect(m.createRoom).toHaveBeenCalledWith({
            name: 'session-s1',
            emptyTimeout: 600,
        });
    });

    it('treats already-exists as success', async () => {
        m.createRoom.mockRejectedValue(
            Object.assign(new Error('x'), { status: 409 })
        );

        expect(await ensureCallRoom('s1')).toBe(true);
        expect(m.warn).not.toHaveBeenCalled();
    });

    it('returns false and logs without the secret on failure', async () => {
        m.createRoom.mockRejectedValue(new Error('boom'));

        expect(await ensureCallRoom('s1')).toBe(false);
        expect(JSON.stringify(m.warn.mock.calls[0])).not.toContain(SECRET);
    });

    it('returns false when unconfigured', async () => {
        vi.stubEnv('LIVEKIT_URL', '');

        expect(await ensureCallRoom('s1')).toBe(false);
        expect(m.createRoom).not.toHaveBeenCalled();
    });
});

describe('closeCallRoom', () => {
    it('deletes the room through the https host', async () => {
        await closeCallRoom('s1');

        expect(m.clientArgs).toHaveBeenCalledWith(
            'https://proj.livekit.cloud',
            'key',
            SECRET,
            { requestTimeout: 3, failover: false }
        );
        expect(m.deleteRoom).toHaveBeenCalledWith('session-s1');
    });

    it('swallows a failure and logs once without the secret', async () => {
        m.deleteRoom.mockRejectedValue(new Error('boom'));

        await expect(closeCallRoom('s1')).resolves.toBeUndefined();

        expect(m.warn).toHaveBeenCalledOnce();
        expect(JSON.stringify(m.warn.mock.calls[0])).not.toContain(SECRET);
    });

    it('treats not-found as success without a warning', async () => {
        m.deleteRoom.mockRejectedValue(
            Object.assign(new Error('nf'), { status: 404 })
        );

        await closeCallRoom('s1');

        expect(m.warn).not.toHaveBeenCalled();
    });

    it('does nothing when unconfigured', async () => {
        vi.stubEnv('LIVEKIT_URL', '');

        await closeCallRoom('s1');

        expect(m.deleteRoom).not.toHaveBeenCalled();
    });
});

describe('callPresence', () => {
    it('present with participants', async () => {
        m.listParticipants.mockResolvedValue([{}, {}]);

        expect(await callPresence('s1')).toBe('present');
    });

    it('empty with no participants, a missing room or no configuration', async () => {
        m.listParticipants.mockResolvedValue([]);
        expect(await callPresence('s1')).toBe('empty');

        m.listParticipants.mockRejectedValue(
            Object.assign(new Error('nf'), { status: 404 })
        );
        expect(await callPresence('s1')).toBe('empty');

        vi.stubEnv('LIVEKIT_API_KEY', '');
        expect(await callPresence('s1')).toBe('empty');
    });

    it('unknown on any other error', async () => {
        m.listParticipants.mockRejectedValue(new Error('500'));

        expect(await callPresence('s1')).toBe('unknown');
        expect(JSON.stringify(m.warn.mock.calls[0])).not.toContain(SECRET);
    });
});

describe('removeParticipant', () => {
    it('kicks the identity from the session room with bounded options', async () => {
        m.removeParticipant.mockResolvedValue(undefined);

        await removeParticipant('s1', 'u1');

        expect(m.removeParticipant).toHaveBeenCalledWith('session-s1', 'u1');
        expect(m.clientArgs.mock.calls[0][3]).toEqual({
            requestTimeout: 3,
            failover: false,
        });
    });

    it('logs a failure without the secret', async () => {
        m.removeParticipant.mockRejectedValue(new Error('boom'));

        await removeParticipant('s1', 'u1');

        expect(JSON.stringify(m.warn.mock.calls[0])).not.toContain(SECRET);
    });
});
