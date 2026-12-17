// @vitest-environment happy-dom
import { useCallback, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideFace } from '../SlideFace';

import type { Rect, Size } from '@/lib/utils/show/layers/geometry';

vi.mock('next/image', () => ({
    default: (p: {
        src: string;
        alt: string;
        onLoad?: (e: { currentTarget: unknown }) => void;
    }) => (
        <img
            src={p.src}
            alt={p.alt}
            data-testid="img"
            onLoad={() =>
                p.onLoad?.({
                    currentTarget: { naturalWidth: 1600, naturalHeight: 900 },
                })
            }
        />
    ),
}));

vi.mock('@/lib/hooks/common', async (orig) => {
    const size = { width: 1000, height: 1000 };

    return {
        ...(await orig<typeof import('@/lib/hooks/common')>()),
        useReducedMotion: () => false,
        useElementSize: () => ({ ref: { current: null }, size }),
    };
});

afterEach(cleanup);

const hidden = new Set<string>();

const calls = { count: 0 };

function Host() {
    const [, setInfo] = useState<{ rect: Rect; natural: Size } | null>(null);

    const onFrame = useCallback((rect: Rect | null, natural: Size | null) => {
        calls.count += 1;

        if (calls.count > 20) throw new Error('onFrame loop');

        setInfo(rect && natural ? { rect, natural } : null);
    }, []);

    return (
        <SlideFace
            slide={{ id: 's1', imageUrl: '/a.png', title: 'T' }}
            variant="canvas"
            edit={{
                hidden,
                preview: null,
                animate: false,
                surface: null,
                onFrame,
            }}
        />
    );
}

describe('SlideFace onFrame', () => {
    it('does not loop when the slide has no explicit focus', () => {
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});

        calls.count = 0;

        render(<Host />);

        const img = screen.getByTestId('img');

        expect(() => fireEvent.load(img)).not.toThrow();
        expect(calls.count).toBeLessThan(5);
        expect(err).not.toHaveBeenCalledWith(
            expect.stringContaining('Maximum update depth')
        );

        err.mockRestore();
    });
});
