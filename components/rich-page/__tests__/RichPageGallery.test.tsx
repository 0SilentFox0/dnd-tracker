// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RichPageGallery } from '../RichPageGallery';

let resolveUpload: (url: string) => void = () => undefined;

const image = {
    uploading: false,
    upload: () => new Promise<string>((r) => (resolveUpload = r)),
};

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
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

describe('RichPageGallery', () => {
    afterEach(cleanup);

    it('keeps a tile removed while an upload was in flight removed', async () => {
        const onChange = vi.fn();

        const { rerender } = render(
            <RichPageGallery
                urls={['a', 'b']}
                max={24}
                image={image}
                onChange={onChange}
            />
        );

        fireEvent.change(screen.getByTestId('drop'), {
            target: { files: [new File(['x'], 'a.png')] },
        });
        rerender(
            <RichPageGallery
                urls={['a']}
                max={24}
                image={image}
                onChange={onChange}
            />
        );
        resolveUpload('new');

        await waitFor(() =>
            expect(onChange).toHaveBeenCalledWith(['a', 'new'])
        );
    });
});
