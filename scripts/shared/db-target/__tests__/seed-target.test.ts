import { describe, expect, it } from 'vitest';

import {
    assertSeedTarget,
    assertStorageTarget,
} from '@/scripts/shared/db-target/seed-target';

describe('seed-target', () => {
    it('refuses non-local hosts without --allow-remote', () => {
        expect(
            assertSeedTarget('postgresql://u:p@localhost:54322/db', false)
        ).toBe('localhost');
        expect(() =>
            assertSeedTarget('postgresql://u:p@db.supabase.co:5432/db', false)
        ).toThrow(/db\.supabase\.co/);
        expect(
            assertSeedTarget('postgresql://u:p@db.supabase.co:5432/db', true)
        ).toBe('db.supabase.co');
        expect(() => assertSeedTarget(undefined, false)).toThrow();
    });

    it('refuses a remote Supabase Storage URL without --allow-remote', () => {
        expect(assertStorageTarget('http://127.0.0.1:54321', false)).toBe(
            '127.0.0.1'
        );
        expect(() =>
            assertStorageTarget('https://abc.supabase.co', false)
        ).toThrow(/abc\.supabase\.co/);
        expect(assertStorageTarget('https://abc.supabase.co', true)).toBe(
            'abc.supabase.co'
        );
        expect(() => assertStorageTarget(undefined, false)).toThrow();
    });
});
