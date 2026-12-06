// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LocationGallery } from '../LocationGallery';

let resolveUpload: (url: string) => void = () => undefined;

vi.mock('@/lib/hooks/world', () => ({
    useLocationImageUpload: () => ({
        uploading: false,
        upload: () => new Promise<string>((r) => (resolveUpload = r)),
    }),
}));
vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: () => <span />,
}));
vi.mock('@/components/ui/file-button', () => ({
    HiddenFileInput: ({ onFile }: { onFile: (f: File) => void }) => (
        <input
            type="file"
            data-testid="drop"
            onChange={(e) => {
                const f = e.target.files?.[0];

                if (f) onFile(f);
            }}
        />
    ),
}));

describe('LocationGallery', () => {
    afterEach(cleanup);

    it('keeps a tile removed while an upload was in flight removed', async () => {
        const onChange = vi.fn();

        const { rerender } = render(
            <LocationGallery
                campaignId="c"
                urls={['a', 'b']}
                onChange={onChange}
            />
        );

        fireEvent.change(screen.getByTestId('drop'), {
            target: { files: [new File(['x'], 'a.png')] },
        });
        rerender(
            <LocationGallery campaignId="c" urls={['a']} onChange={onChange} />
        );
        resolveUpload('new');

        await waitFor(() =>
            expect(onChange).toHaveBeenCalledWith(['a', 'new'])
        );
    });
});
