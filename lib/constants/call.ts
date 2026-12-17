export const CALL_TOKEN_TTL = '5m';

export const CALL_ROOM_EMPTY_TIMEOUT_S = 10 * 60;

export const CALL_TOKEN_RATE_LIMIT = { limit: 20, windowSeconds: 10 * 60 };

export const CALL_ALONE_LEAVE_MS = 5 * 60_000;

export const CALL_SILENCE_LEAVE_MS = 30 * 60_000;

export const CALL_MAX_TILES = 6;

export const CALL_VIDEO = {
    width: 320,
    height: 180,
    fps: 15,
    maxBitrate: 150_000,
} as const;

export const CALL_SPEAKER_FADE_MS = 3_000;

export const CALL_MUTE_KEY = 'KeyM';

export const CALL_TOKEN_CAMS_KEY = 'KeyV';

export const CALL_TOKEN_CAM_MIN_PX = 40;

export const CALL_TOKEN_CAM_OFF_PX = 34;

export const CALL_TOKEN_CAM_MAX = 6;
