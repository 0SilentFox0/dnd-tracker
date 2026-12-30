// @vitest-environment happy-dom
import { useEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBookPages } from '@/lib/hooks/common/useBookPages';

let api: ReturnType<typeof useBookPages>;

let resize: () => void;

function Column({
    heights,
    pageHeight = 100,
    resetKey = 'a',
}: {
    heights: number[];
    pageHeight?: number;
    resetKey?: string;
}) {
    const { measureRef, pages, pageOf } = useBookPages({
        blocks: heights.length,
        pageHeight,
        resetKey,
    });

    useEffect(() => {
        api = { measureRef, pages, pageOf };
    });

    return (
        <div ref={measureRef}>
            {heights.map((height, i) => (
                <div key={i} data-height={height} />
            ))}
        </div>
    );
}

beforeEach(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: () => void) {
                resize = callback;
            }
            observe() {}
            disconnect() {}
        }
    );
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
            return {
                height: Number(this.getAttribute('data-height')),
            } as DOMRect;
        }
    );
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('useBookPages', () => {
    it('splits the measured blocks and finds the page of a block', () => {
        render(<Column heights={[60, 60, 60]} />);

        expect(api.pages).toHaveLength(3);
        expect(api.pageOf(2)).toBe(2);
        expect(api.pageOf(99)).toBe(2);
    });

    it('measures the new section under a new key', () => {
        const view = render(<Column heights={[60, 60]} />);

        view.rerender(<Column heights={[30, 30]} resetKey="b" />);

        expect(api.pages).toEqual([{ from: 0, to: 2 }]);
    });

    it('follows a block that grew', () => {
        const view = render(<Column heights={[30, 30]} />);

        view.container
            .querySelector('[data-height]')
            ?.setAttribute('data-height', '90');
        act(resize);

        expect(api.pages).toHaveLength(2);
    });

    it('keeps one page without a page height', () => {
        render(<Column heights={[60, 60]} pageHeight={0} />);

        expect(api.pages).toEqual([{ from: 0, to: 2 }]);
    });
});
