// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useScrollIntoViewOnChange } from '../useScrollIntoViewOnChange';

const scrollIntoView = vi.fn();

const original = Element.prototype.scrollIntoView;

function Probe({ dep }: { dep: string }) {
    const ref = useScrollIntoViewOnChange(dep);

    return <div ref={ref} />;
}

function stubMotion(reduce: boolean) {
    vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
            matches: reduce,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        }))
    );
}

afterEach(() => {
    cleanup();
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = original;
});

describe('useScrollIntoViewOnChange', () => {
    it('stays quiet on mount and scrolls once when the dep changes', () => {
        stubMotion(false);
        Element.prototype.scrollIntoView = scrollIntoView;

        const { rerender } = render(<Probe dep="a" />);

        expect(scrollIntoView).not.toHaveBeenCalled();

        rerender(<Probe dep="b" />);

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
        expect(scrollIntoView).toHaveBeenCalledWith({
            block: 'nearest',
            behavior: 'smooth',
        });

        rerender(<Probe dep="b" />);

        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it('does not animate under prefers-reduced-motion', () => {
        stubMotion(true);
        Element.prototype.scrollIntoView = scrollIntoView;

        const { rerender } = render(<Probe dep="a" />);

        rerender(<Probe dep="b" />);

        expect(scrollIntoView).toHaveBeenCalledWith({
            block: 'nearest',
            behavior: 'auto',
        });
    });
});
