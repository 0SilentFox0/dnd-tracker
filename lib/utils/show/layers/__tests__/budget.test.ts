import { describe, expect, it } from 'vitest';

import {
    deckBytes,
    layerBudget,
    layerPoints,
} from '@/lib/utils/show/layers/budget';
import type { LayerAction } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { DrawShape, SlideLayer } from '@/types/media/show-layers';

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

    it('violationAfter judges the layers as they would be after the action', () => {
        const longStroke = (id: string): DrawShape => ({
            id,
            kind: 'stroke',
            color: 'gold',
            width: 'm',
            pts: Array.from({ length: 1000 }, (_, i) => 0.1234 + (i % 7) / 10000),
        });

        const base = slide([drawing('layer-a1', [longStroke('s1')])]);

        const b = layerBudget(base);

        const add = (n: number): LayerAction[] => [
            {
                type: 'layerAdd',
                slideId: base.id,
                layer: drawing(
                    'layer-b1',
                    Array.from({ length: n }, (_, i) => longStroke(`n${i}`))
                ),
            },
        ];

        expect(b.violationAfter(add(1))).toBeNull();
        expect(b.violationAfter(add(5))).toBe('bytes');
    });

    it('violationAfter reports points before bytes', () => {
        const b = layerBudget(slide([drawing('layer-a1', [stroke(1900)])]));

        const more: LayerAction = {
            type: 'layerAdd',
            slideId: 'slide-0001',
            layer: drawing('layer-b1', [stroke(2200)]),
        };

        expect(b.violationAfter([more])).toBe('points');
    });

    it('deckBytes is the JSON length', () => {
        const draft = { slides: [slide([])] };

        expect(deckBytes(draft)).toBe(JSON.stringify(draft.slides).length);
    });
});
