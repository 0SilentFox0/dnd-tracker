import {
    AccessToken,
    RoomServiceClient,
    TrackSource,
} from 'livekit-server-sdk';

import 'server-only';
import {
    CALL_ROOM_EMPTY_TIMEOUT_S,
    CALL_TOKEN_TTL,
} from '@/lib/constants/media/call';
import { logger } from '@/lib/utils/common/logger';

type Credentials = { url: string; key: string; secret: string };

function credentials(): Credentials | null {
    const url = process.env.LIVEKIT_URL;

    const key = process.env.LIVEKIT_API_KEY;

    const secret = process.env.LIVEKIT_API_SECRET;

    return url && key && secret ? { url, key, secret } : null;
}

export const isCallConfigured = (): boolean => credentials() !== null;

export const callRoomName = (sessionId: string) => `session-${sessionId}`;

const httpHost = (url: string) =>
    url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');

const roomService = (creds: Credentials) =>
    new RoomServiceClient(httpHost(creds.url), creds.key, creds.secret, {
        requestTimeout: 3,
        failover: false,
    });

const isNotFound = (err: unknown) =>
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status: unknown }).status === 404;

const isAlreadyExists = (err: unknown) =>
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status: unknown }).status === 409;

/** Rooms are created here only (LiveKit auto-create is off); true when the room exists. */
export async function ensureCallRoom(sessionId: string): Promise<boolean> {
    const creds = credentials();

    if (!creds) return false;

    try {
        await roomService(creds).createRoom({
            name: callRoomName(sessionId),
            emptyTimeout: CALL_ROOM_EMPTY_TIMEOUT_S,
        });

        return true;
    } catch (err) {
        if (isAlreadyExists(err)) return true;

        logger.warn('[call] createRoom failed', { sessionId }, err);

        return false;
    }
}

export async function createCallToken(i: {
    sessionId: string;
    userId: string;
    name: string;
    isDM: boolean;
    video: boolean;
}): Promise<{ token: string; url: string }> {
    const creds = credentials();

    if (!creds) throw new Error('call is not configured');

    const token = new AccessToken(creds.key, creds.secret, {
        identity: i.userId,
        name: i.name,
        ttl: CALL_TOKEN_TTL,
        metadata: JSON.stringify({ role: i.isDM ? 'dm' : 'player' }),
    });

    token.addGrant({
        room: callRoomName(i.sessionId),
        roomJoin: true,
        canSubscribe: true,
        canPublish: true,
        canPublishData: false,
        canUpdateOwnMetadata: false,
        canPublishSources: i.video
            ? [TrackSource.MICROPHONE, TrackSource.CAMERA]
            : [TrackSource.MICROPHONE],
    });

    return { token: await token.toJwt(), url: creds.url };
}

export async function closeCallRoom(sessionId: string): Promise<void> {
    const creds = credentials();

    if (!creds) return;

    try {
        await roomService(creds).deleteRoom(callRoomName(sessionId));
    } catch (err) {
        if (!isNotFound(err))
            logger.warn('[call] deleteRoom failed', { sessionId }, err);
    }
}

export async function callPresence(
    sessionId: string
): Promise<'present' | 'empty' | 'unknown'> {
    const creds = credentials();

    if (!creds) return 'empty';

    try {
        const people = await roomService(creds).listParticipants(
            callRoomName(sessionId)
        );

        return people.length > 0 ? 'present' : 'empty';
    } catch (err) {
        if (isNotFound(err)) return 'empty';

        logger.warn('[call] listParticipants failed', { sessionId }, err);

        return 'unknown';
    }
}

export async function removeParticipant(
    sessionId: string,
    userId: string
): Promise<void> {
    const creds = credentials();

    if (!creds) return;

    try {
        await roomService(creds).removeParticipant(
            callRoomName(sessionId),
            userId
        );
    } catch (err) {
        if (!isNotFound(err))
            logger.warn('[call] removeParticipant failed', { sessionId }, err);
    }
}
