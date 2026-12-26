// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { DrawingSvg } from '../DrawingSvg';

import type { SlideLayer } from '@/types/media/show-layers';

afterEach(cleanup);

const layer = (shapes: never[]): Extract<SlideLayer, { type: 'drawing' }> => ({
    id: 'l1',
    type: 'drawing',
    start: 'auto',
    shapes,
});

const base = { color: 'ember', width: 'm' } as const;

describe('DrawingSvg', () => {
    it('renders each shape kind with ink stroke', () => {
        const shapes = [
            { id: 'a', kind: 'stroke', pts: [0, 0, 0.5, 0.5], ...base },
            { id: 'b', kind: 'line', pts: [0, 0, 1, 1], ...base },
            { id: 'c', kind: 'arrow', pts: [0, 0, 1, 1], ...base },
            { id: 'd', kind: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 }, ...base },
            { id: 'e', kind: 'ellipse', box: { x: 0, y: 0, w: 0.5, h: 0.5 }, ...base },
            { id: 'f', kind: 'text', at: [0.1, 0.1], text: 'Hi', size: 'm', ...base },
        ] as never[];

        const { container } = render(
            <DrawingSvg layers={[layer(shapes)]} aspect={2} />
        );

        expect(container.querySelector('polyline')).not.toBeNull();
        expect(container.querySelectorAll('line').length).toBe(2);
        expect(container.querySelector('polygon')).not.toBeNull();
        expect(container.querySelector('rect')).not.toBeNull();
        expect(container.querySelector('ellipse')).not.toBeNull();
        expect(container.querySelector('text')?.textContent).toBe('Hi');
        expect(
            container.querySelector('polyline')?.getAttribute('stroke')
        ).toBe('var(--ink-ember)');
        expect(container.querySelectorAll('[data-shape-id]').length).toBe(6);
    });

    it('viewBox height follows the aspect', () => {
        const { container } = render(
            <DrawingSvg layers={[layer([])]} aspect={2} />
        );

        expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
            '0 0 1000 500'
        );
    });
});
