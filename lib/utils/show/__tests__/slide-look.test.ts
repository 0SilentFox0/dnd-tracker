import { describe, expect, it } from 'vitest';

import { isImageSlide, lookOf, normalizeLook } from '../slide-look';

describe('slide-look', () => {
    it('lookOf resolves defaults', () => {
        expect(lookOf({ id: 'a' })).toEqual({
            fit: 'contain',
            focus: { x: 0.5, y: 0.5 },
            kenBurns: null,
            caption: { pos: 'bottom', align: 'center', scrim: true },
        });
    });

    it('lookOf keeps explicit values', () => {
        const look = lookOf({
            id: 'a',
            fit: 'cover',
            focus: { x: 0.2, y: 0.8 },
            kenBurns: 'left',
            captionStyle: { pos: 'top', align: 'end', scrim: false },
        });

        expect(look.fit).toBe('cover');
        expect(look.focus).toEqual({ x: 0.2, y: 0.8 });
        expect(look.caption).toEqual({ pos: 'top', align: 'end', scrim: false });
    });

    it('normalizeLook drops focus without cover and empty captionStyle', () => {
        expect(
            normalizeLook({ id: 'a', focus: { x: 0.1, y: 0.1 }, captionStyle: {} })
        ).toEqual({ id: 'a' });
        expect(
            normalizeLook({ id: 'a', fit: 'cover', focus: { x: 0.1, y: 0.1 } })
                .focus
        ).toEqual({ x: 0.1, y: 0.1 });
    });

    it('isImageSlide excludes kinds and empty slides', () => {
        expect(isImageSlide({ id: 'a', imageUrl: 'u' })).toBe(true);
        expect(isImageSlide({ id: 'a', kind: 'text', text: 't' })).toBe(false);
        expect(isImageSlide({ id: 'a' })).toBe(false);
    });
});
