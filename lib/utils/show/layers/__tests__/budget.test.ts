import { describe, expect, it } from 'vitest';

import {
    deckBytes,
    layerBudget,
    layerPoints,
} from '@/lib/utils/show/layers/budget';
import type { Slide } from '@/types/show';
import type { DrawShape, SlideLayer } from '@/types/show-layers';

const stroke = (n: number): DrawShape => ({
    id: 's1',
    kind: 'stroke',
    color: 'gold',
    width: 'm',
    pts: Array.from({ length: n * 2 }, () => 0.5),
});

const drawing = (id: string, shapes: DrawShape[]): SlideLayer => ({
    id,
    type: 'drawing',
    start: 'auto',
    shapes,
});

const slide = (layers: SlideLayer[]): Slide => ({
    id: 'slide-0001',
    imageUrl: 'https://x.co/a.webp',
    layers,
});

describe('budget', () => {
    it('counts stroke and line points', () => {
        const line: DrawShape = {
            id: 's2',
            kind: 'line',
            color: 'gold',
            width: 's',
            pts: [0, 0, 1, 1],
        };

        expect(layerPoints([drawing('layer-a1', [stroke(10), line])])).toBe(12);
    });

    it('limits layers at 24', () => {
        const layers = Array.from({ length: 24 }, (_, i) =>
            drawing(`layer-${i}`, [])
        );

        expect(layerBudget(slide(layers.slice(0, 23))).canAddLayer).toBe(true);
        expect(layerBudget(slide(layers)).canAddLayer).toBe(false);
    });

    it('limits total points at 4000', () => {
        const b = layerBudget(slide([drawing('layer-a1', [stroke(500)])]));

        expect(b.canAddPoints(3500)).toBe(true);
        expect(b.canAddPoints(3501)).toBe(false);
    });

    it('canAddShape needs an existing drawing layer', () => {
        const b = layerBudget(slide([drawing('layer-a1', [])]));

        expect(b.canAddShape('layer-a1')).toBe(true);
        expect(b.canAddShape('nope')).toBe(false);
    });

    it('deckBytes is the JSON length', () => {
        const draft = { slides: [slide([])] };

        expect(deckBytes(draft)).toBe(JSON.stringify(draft.slides).length);
    });
});
