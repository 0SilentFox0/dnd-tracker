import { SOUND_INTAKE_RATE_LIMIT } from '@/lib/constants/media/soundboard';
import { DAY_MS } from '@/lib/constants/platform/time';

/** Longer than any editor stays open with an upload that is not saved yet. */
export const UPLOAD_ORPHAN_MIN_AGE_MS = 7 * DAY_MS;

const HOUR = 3600;

const TEN_MINUTES = 600;

/** Upload tickets per user. A terrain save takes up to 8 mask tickets plus 2 for the bake; a playlist or a deck is uploaded in one go. */
export const UPLOAD_TICKET_LIMITS = {
    'track-upload': { limit: 300, windowSeconds: HOUR },
    'slide-upload': { limit: 300, windowSeconds: HOUR },
    'map-background-upload': { limit: 240, windowSeconds: TEN_MINUTES },
    'world-terrainMask-upload': { limit: 240, windowSeconds: TEN_MINUTES },
    'world-map-upload': { limit: 120, windowSeconds: TEN_MINUTES },
    'world-location-upload': { limit: 120, windowSeconds: TEN_MINUTES },
    'world-unitProfile-upload': { limit: 120, windowSeconds: TEN_MINUTES },
    'world-spellProfile-upload': { limit: 120, windowSeconds: TEN_MINUTES },
    'world-campaignLore-upload': { limit: 120, windowSeconds: TEN_MINUTES },
    'sound-upload': SOUND_INTAKE_RATE_LIMIT,
    'user-avatar-upload': { limit: 10, windowSeconds: TEN_MINUTES },
    'user-dice-image-upload': { limit: 10, windowSeconds: TEN_MINUTES },
    'feedback-image-upload': { limit: 20, windowSeconds: HOUR },
} as const;

export type UploadTicketScope = keyof typeof UPLOAD_TICKET_LIMITS;
