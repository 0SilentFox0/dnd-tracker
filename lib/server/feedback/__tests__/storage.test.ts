import { beforeEach, describe, expect, it, vi } from 'vitest';

const info = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({ storage: { from: () => ({ info }) } }),
}));
vi.mock('@/lib/supabase/buckets', () => ({ ensureBucket: vi.fn() }));

import { verifyFeedbackAttachments } from '@/lib/server/feedback/storage';

const path = (user: string, ext = 'png') => `${user}/${'a'.repeat(32)}.${ext}`;

beforeEach(() => {
    info.mockReset().mockResolvedValue({
        data: { size: 1000, contentType: 'image/png' },
        error: null,
    });
});

describe('verifyFeedbackAttachments', () => {
    it('accepts the user’s own existing images', async () => {
        expect(await verifyFeedbackAttachments('a1', [path('a1')])).toBe(true);
    });

    it('accepts no attachments without touching storage', async () => {
        expect(await verifyFeedbackAttachments('a1', [])).toBe(true);
        expect(info).not.toHaveBeenCalled();
    });

    it('rejects another user’s path', async () => {
        expect(await verifyFeedbackAttachments('a1', [path('b2')])).toBe(false);
    });

    it('rejects a malformed path or extension', async () => {
        expect(await verifyFeedbackAttachments('a1', ['a1/../x.png'])).toBe(
            false
        );
        expect(await verifyFeedbackAttachments('a1', [path('a1', 'gif')])).toBe(
            false
        );
    });

    it('rejects duplicates and more than five', async () => {
        expect(
            await verifyFeedbackAttachments('a1', [path('a1'), path('a1')])
        ).toBe(false);

        const many = Array.from(
            { length: 6 },
            (_, i) => `a1/${String(i).repeat(32)}.png`
        );

        expect(await verifyFeedbackAttachments('a1', many)).toBe(false);
    });

    it('rejects a missing, oversized or non-image object', async () => {
        info.mockResolvedValueOnce({ data: null, error: new Error('nf') });
        expect(await verifyFeedbackAttachments('a1', [path('a1')])).toBe(false);

        info.mockResolvedValueOnce({
            data: { size: 6 * 1024 * 1024, contentType: 'image/png' },
            error: null,
        });
        expect(await verifyFeedbackAttachments('a1', [path('a1')])).toBe(false);

        info.mockResolvedValueOnce({
            data: { size: 10, contentType: 'text/html' },
            error: null,
        });
        expect(await verifyFeedbackAttachments('a1', [path('a1')])).toBe(false);
    });
});
