import { describe, expect, it } from 'vitest';

import { MAX_TRACKS_PER_CAMPAIGN } from '@/lib/constants/media/music';
import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';
import {
    UPLOAD_TICKET_LIMITS,
    type UploadTicketScope,
} from '@/lib/constants/platform/upload-limits';
import { WORLD_MASK_COUNT } from '@/lib/constants/terrain/world-channels';
import { limitUploadTicket } from '@/lib/utils/api/request/upload-limit';

const drain = async (userId: string, scope: UploadTicketScope) => {
    for (let i = 0; i < UPLOAD_TICKET_LIMITS[scope].limit; i++)
        expect(await limitUploadTicket(userId, scope)).toBeNull();
};

describe('limitUploadTicket', () => {
    it('answers 429 past the limit, per user and per scope', async () => {
        await drain('u1', 'user-avatar-upload');

        const blocked = await limitUploadTicket('u1', 'user-avatar-upload');

        expect(blocked?.status).toBe(429);
        expect(Number(blocked?.headers.get('Retry-After'))).toBeGreaterThan(0);
        expect(await limitUploadTicket('u2', 'user-avatar-upload')).toBeNull();
        expect(
            await limitUploadTicket('u1', 'user-dice-image-upload')
        ).toBeNull();
    });

    it('leaves room for real work', () => {
        const saveAndBake = WORLD_MASK_COUNT + 2;

        expect(
            UPLOAD_TICKET_LIMITS['world-terrainMask-upload'].limit / saveAndBake
        ).toBeGreaterThanOrEqual(20);
        expect(
            UPLOAD_TICKET_LIMITS['map-background-upload'].limit / saveAndBake
        ).toBeGreaterThanOrEqual(20);
        expect(UPLOAD_TICKET_LIMITS['track-upload'].limit).toBeGreaterThan(
            MAX_TRACKS_PER_CAMPAIGN
        );
        expect(
            UPLOAD_TICKET_LIMITS['slide-upload'].limit
        ).toBeGreaterThanOrEqual(2 * MAX_SLIDES_PER_DECK);
    });
});
