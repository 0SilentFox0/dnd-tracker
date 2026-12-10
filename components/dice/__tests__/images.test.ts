// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createImageCache } from '../images';

const made: FakeImage[] = [];

class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    order: string[] = [];
    private _crossOrigin = '';
    private _src = '';

    constructor() {
        made.push(this);
    }

    set crossOrigin(v: string) {
        this._crossOrigin = v;
        this.order.push('crossOrigin');
    }

    get crossOrigin() {
        return this._crossOrigin;
    }

    set src(v: string) {
        this._src = v;
        this.order.push('src');
    }

    get src() {
        return this._src;
    }
}

beforeEach(() => {
    made.length = 0;
    vi.stubGlobal('Image', FakeImage);
});

afterEach(() => vi.unstubAllGlobals());

describe('createImageCache', () => {
    it('sets crossOrigin before src and loads once per url', () => {
        const onLoad = vi.fn();

        const cache = createImageCache(onLoad);

        cache.preload('u1');
        cache.preload('u1');

        expect(made).toHaveLength(1);
        expect(made[0].order).toEqual(['crossOrigin', 'src']);
        expect(made[0].crossOrigin).toBe('anonymous');
        expect(cache.get('u1')).toBeNull();

        made[0].onload?.();

        expect(onLoad).toHaveBeenCalledWith('u1');
        expect(onLoad).toHaveBeenCalledTimes(1);
        expect(cache.get('u1')).toBe(made[0]);
    });

    it('a failing image stays null, warns and does not throw', () => {
        const warn = vi
            .spyOn(console, 'warn')
            .mockImplementation(() => undefined);

        const onLoad = vi.fn();

        const cache = createImageCache(onLoad);

        cache.preload('bad');
        expect(() => made[0].onerror?.()).not.toThrow();
        expect(cache.get('bad')).toBeNull();
        expect(onLoad).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
        cache.preload('bad');
        expect(made).toHaveLength(1);
        warn.mockRestore();
    });

    it('dispose clears the cache', () => {
        const cache = createImageCache(vi.fn());

        cache.preload('u');
        made[0].onload?.();
        cache.dispose();

        expect(cache.get('u')).toBeNull();
    });
});
