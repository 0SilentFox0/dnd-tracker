import { describe, expect, it } from 'vitest';

import {
    isUnsupportedSlideFile,
    mapSlideUrls,
    removedSlideUrls,
    slideImageUrls,
} from '../deck-files';

const s = (id: string, imageUrl: string) => ({ id, imageUrl });

describe('removedSlideUrls', () => {
    it('лише зниклі картинки, без дублікатів і без тих, що треба зберегти', () => {
        const before = [
            s('a', 'u1'),
            s('b', 'u2'),
            s('c', 'u2'),
            s('d', 'u3'),
            s('e', 'u4'),
        ];

        const after = [s('a', 'u1')];

        expect(removedSlideUrls(before, after, ['u3']).sort()).toEqual([
            'u2',
            'u4',
        ]);
    });

    it('картинка лишилася в іншому слайді — не видаляється', () => {
        expect(
            removedSlideUrls([s('a', 'u1'), s('b', 'u2')], [s('c', 'u2')], [])
        ).toEqual(['u1']);
    });
});

describe('isUnsupportedSlideFile', () => {
    it('rejects icons and non-images, accepts images and unknown types', () => {
        expect(
            isUnsupportedSlideFile({ name: 'a.ico', type: 'image/x-icon' })
        ).toBe(true);
        expect(isUnsupportedSlideFile({ name: 'a.ico', type: '' })).toBe(true);
        expect(
            isUnsupportedSlideFile({ name: 'a.pdf', type: 'application/pdf' })
        ).toBe(true);
        expect(isUnsupportedSlideFile({ name: 'a.png', type: 'image/png' })).toBe(
            false
        );
        expect(isUnsupportedSlideFile({ name: 'a.png', type: '' })).toBe(false);
    });
});

describe('text slides in deck files', () => {
    it('slides without imageUrl are ignored', () => {
        expect(slideImageUrls([{ imageUrl: 'u1' }, {}])).toEqual(['u1']);
        expect(
            removedSlideUrls([{ imageUrl: 'u1' }, {}], [{}], [])
        ).toEqual(['u1']);
    });
});

describe('overlay files', () => {
    const overlay = (kind: 'upload' | 'content', url: string) => ({
        id: 'layer-o1',
        type: 'image' as const,
        start: 'auto' as const,
        appear: 'none' as const,
        box: { x: 0, y: 0, w: 0.2, h: 0.2 },
        src:
            kind === 'upload'
                ? { kind, url }
                : { kind, url, ref: { type: 'unit' as const, id: 'u1' } },
    });

    it('upload overlays count as slide files, content ones do not', () => {
        const slide = {
            id: 'a',
            imageUrl: 'u1',
            layers: [overlay('upload', 'ov1'), overlay('content', 'ct1')],
        };

        expect(slideImageUrls([slide])).toEqual(['u1', 'ov1']);
    });

    it('removedSlideUrls returns a removed overlay url', () => {
        const before = [{ imageUrl: 'u1', layers: [overlay('upload', 'ov1')] }];

        expect(removedSlideUrls(before, [{ imageUrl: 'u1' }], [])).toEqual(['ov1']);
    });

    it('mapSlideUrls rewrites only upload sources', () => {
        const slide = {
            id: 'a',
            imageUrl: 'u1',
            layers: [overlay('upload', 'ov1'), overlay('content', 'ct1')],
        };

        const out = mapSlideUrls(slide, (u) => `m-${u}`);

        expect(out.imageUrl).toBe('m-u1');
        expect(out.layers?.map((l) => l.type === 'image' && l.src.url)).toEqual(['m-ov1', 'ct1']);
    });
});
