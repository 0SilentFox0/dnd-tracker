// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import {
    createKeyedStorage,
    createStorageValue,
} from '@/lib/hooks/common/storage-value';

afterEach(() => window.localStorage.clear());

describe('createStorageValue with null serialize', () => {
    it('removes the key and reads null back', () => {
        const store = createStorageValue<string | null>('n1', null, {
            parse: (r) => r,
            serialize: (v) => v,
        });

        store.set('x');
        expect(window.localStorage.getItem('n1')).toBe('x');
        store.set(null);
        expect(window.localStorage.getItem('n1')).toBeNull();
        expect(store.get()).toBeNull();
    });
});

describe('createKeyedStorage', () => {
    it('returns one instance per key', () => {
        const of = createKeyedStorage((k) =>
            createStorageValue(k, 0, {
                parse: (r) => Number(r ?? 0),
                serialize: String,
            })
        );

        expect(of('a')).toBe(of('a'));
        expect(of('a')).not.toBe(of('b'));
        of('a').set(2);
        expect(window.localStorage.getItem('a')).toBe('2');
        expect(of('b').get()).toBe(0);
    });
});
