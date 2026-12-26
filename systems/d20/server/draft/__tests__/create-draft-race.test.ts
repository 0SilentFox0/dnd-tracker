import { describe, expect, it, vi } from 'vitest';

import { createD20Draft } from '../create-draft';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';

const insert = vi.fn();

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/server/systems/kit/hero', () => ({
    countPlayerCharacters: async () => 0,
    insertPlayerDraft: (...a: unknown[]) => insert(...a),
}));
vi.mock('../draft-class', () => ({
    parseDraftBody: async () => ({ data: { race: 'Nobody' } }),
}));
vi.mock('../draft-rules', () => ({ draftRejection: () => undefined }));
vi.mock('../../hero/race-slots', () => ({
    loadRaceProgression: async () => null,
    startingSlots: vi.fn(),
}));

describe('createD20Draft', () => {
    it('answers 404 to a race the campaign does not have and writes nothing', async () => {
        const res = await createD20Draft(
            new Request('http://x', { method: 'POST' }),
            { id: 'c1', members: [] } as never,
            { userId: 'u1' } as never
        );

        expect(res.status).toBe(404);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.RACE_NOT_FOUND,
        });
        expect(insert).not.toHaveBeenCalled();
    });
});
