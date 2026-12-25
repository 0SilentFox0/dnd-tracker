import { describe, expect, it } from 'vitest';

import { adaptCompendium } from '../adapt';

import '@/lib/test/install-systems';

describe('a category named like a method of every object', () => {
    it.each(['toString', 'valueOf', 'hasOwnProperty'])(
        '%s is reported as unsupported',
        (kind) => {
            const result = adaptCompendium({
                [kind]: [{ name: 'A', source: 'X' }],
            });

            expect(result.entries).toEqual([]);
            expect(result.issues.map((i) => i.code)).toEqual([
                'UNSUPPORTED_CATEGORY',
            ]);
        }
    );
});
