import { createHash } from 'node:crypto';

import type { MediaItem, MediaReason } from '@/types/content/compendium-import';
export type {
    MediaItem,
    MediaReason,
    MediaTarget,
} from '@/types/content/compendium-import';

export type MediaRole = 'avatar' | 'icon' | 'inline';

export interface MediaRef {
    url: string;
    role: MediaRole;
    path: string;
    mediaId?: string;
    alt?: string;
    skip?: MediaReason;
}

export interface MediaQueueState {
    version: 1;
    items: MediaItem[];
    skipped: Partial<Record<MediaReason, number>>;
}

export const emptyMediaState = (): MediaQueueState => ({
    version: 1,
    items: [],
    skipped: {},
});

export const MEDIA_LIMITS = {
    perImport: 1000,
    bytes: 1024 * 1024,
    urlLength: 1024,
    batch: 30,
    concurrency: 6,
    deadlineMs: 25_000,
    leaseMs: 90_000,
    maxAttempts: 3,
    knownRuns: 50,
    failuresShown: 100,
} as const;

export const mediaIdOf = (url: string): string =>
    createHash('sha256').update(url).digest('hex').slice(0, 24);
