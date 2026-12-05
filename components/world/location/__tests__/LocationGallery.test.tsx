// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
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
vi.mock('@/components/common/fields/FileDropZone', () => ({
    FileDropZone: ({ onFile }: { onFile: (f: File) => void }) => (
        <button
            data-testid="drop"
            onClick={() => onFile(new File(['x'], 'a.png'))}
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

        screen.getByTestId('drop').click();
        rerender(
            <LocationGallery campaignId="c" urls={['a']} onChange={onChange} />
        );
        resolveUpload('new');

        await waitFor(() =>
            expect(onChange).toHaveBeenCalledWith(['a', 'new'])
        );
    });
});
