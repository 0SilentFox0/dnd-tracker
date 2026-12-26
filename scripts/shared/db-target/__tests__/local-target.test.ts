import { describe, expect, it } from 'vitest';

import { assertLocalTarget } from '@/scripts/shared/db-target/local-target';

describe('assertLocalTarget', () => {
    it('lets a local database pass', () =>
        expect(assertLocalTarget('postgresql://u:p@localhost:54322/db')).toBe(
            'localhost'
        ));

    it('refuses a remote one without naming a flag that the script does not have', () => {
        const run = () =>
            assertLocalTarget('postgresql://u:p@db.example.invalid:5432/db');

        expect(run).toThrow(/db\.example\.invalid.*only .*local/);
        expect(run).not.toThrow(/allow-remote/);
    });

    it('refuses an empty target', () =>
        expect(() => assertLocalTarget(undefined)).toThrow(/DATABASE_URL/));
});
