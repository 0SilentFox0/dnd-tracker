// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecordDialog } from '../RecordDialog';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const mocks = vi.hoisted(() => ({
    decode: vi.fn(),
    upload: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/hooks/soundboard', () => ({
    useLibraryMutations: () => ({
        upload: { mutateAsync: mocks.upload, isPending: false },
    }),
    useSoundRecorder: () => ({
        state: 'idle',
        result: new Blob(['x'], { type: 'audio/webm' }),
        elapsedMs: 1000,
        start: vi.fn(),
        stop: vi.fn(),
    }),
}));
vi.mock('@/lib/utils/soundboard/decode-duration', () => ({
    decodeDurationMs: mocks.decode,
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useNotify: () => vi.fn(),
}));

enableRealIntl();

afterEach(cleanup);

describe('RecordDialog', () => {
    it('a second click while the duration is decoded uploads once', async () => {
        let land = () => {};

        mocks.decode.mockReturnValue(
            new Promise((resolve) => {
                land = () => resolve(1200);
            })
        );

        await renderWithIntl(<RecordDialog open onClose={vi.fn()} />, {
            locale: 'en',
            namespaces: ['common', 'soundboard'],
        });

        const save = screen.getByRole('button', { name: /save/i });

        fireEvent.click(save);
        fireEvent.click(save);
        land();

        await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
        expect(mocks.upload).toHaveBeenCalledTimes(1);
    });
});
