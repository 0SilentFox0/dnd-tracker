// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { MapBleed } from '../MapBleed';

import { markPainted } from '@/lib/utils/canvas/paint-mark';

const draw = vi.fn();

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage: draw,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 200,
        height: 100,
    } as DOMRect);
});

afterEach(() => {
    cleanup();
    draw.mockReset();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

it('copies a still map once and again only after it was repainted or moved', () => {
    const root = document.createElement('div');

    root.innerHTML =
        '<div data-map-content></div><div data-map-bleed-source><canvas></canvas></div>';
    document.body.append(root);

    render(<MapBleed sourceRef={{ current: root }} rotated={false} />);

    vi.advanceTimersByTime(30_000);
    expect(draw).toHaveBeenCalledTimes(1);

    markPainted(root.querySelector('canvas')!);
    vi.advanceTimersByTime(10_000);
    expect(draw).toHaveBeenCalledTimes(2);

    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue({
        left: 0,
        top: 0,
        width: 300,
        height: 100,
    } as DOMRect);
    vi.advanceTimersByTime(10_000);
    expect(draw).toHaveBeenCalledTimes(3);

    root.remove();
});
