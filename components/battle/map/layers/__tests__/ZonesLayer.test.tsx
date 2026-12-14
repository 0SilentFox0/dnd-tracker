// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ZonesLayer } from '../ZonesLayer';

afterEach(cleanup);

describe('ZonesLayer', () => {
    it('hex zone draws one polygon per cell with a non-scaling stroke', () => {
        const { container } = render(
            <svg>
                <ZonesLayer
                    grid="hex"
                    zones={{ ally: [{ x: 1, y: 1, w: 2, h: 3 }], enemy: [] }}
                />
            </svg>
        );

        const polygons = container.querySelectorAll('polygon');

        expect(polygons).toHaveLength(6);
        polygons.forEach((p) =>
            expect(p.getAttribute('vector-effect')).toBe('non-scaling-stroke')
        );
    });
});
