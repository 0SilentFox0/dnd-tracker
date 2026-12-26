import { describe, expect, it } from 'vitest';

import {
    newLayerId,
    newShapeId,
    reidLayers,
} from '@/lib/utils/show/layers/ids';
import type { SlideLayer } from '@/types/media/show-layers';

describe('ids', () => {
    it('match the schema format', () => {
        expect(newLayerId()).toMatch(/^l[a-z0-9]{10}$/);
        expect(newShapeId()).toMatch(/^s[a-z0-9]{10}$/);
        expect(newLayerId()).toMatch(/^[A-Za-z0-9_-]{6,40}$/);
    });

    it('reidLayers renames layers and shapes, keeps content', () => {
        const layers: SlideLayer[] = [
            {
                id: 'layer-old',
                type: 'drawing',
                start: 'auto',
                shapes: [
                    {
                        id: 'shape-old',
                        kind: 'rect',
                        color: 'gold',
                        width: 's',
                        box: { x: 0, y: 0, w: 0.1, h: 0.1 },
                    },
                ],
            },
        ];

        const out = reidLayers(layers) ?? [];

        expect(out[0].id).not.toBe('layer-old');
        expect(out[0].type === 'drawing' && out[0].shapes[0].id).not.toBe(
            'shape-old'
        );
        expect(out[0]).toMatchObject({ type: 'drawing', start: 'auto' });
        expect(reidLayers(undefined)).toBeUndefined();
    });
});
