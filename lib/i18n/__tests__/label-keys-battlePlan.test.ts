import { describe, expect, it } from 'vitest';

import en from '@/messages/en/battlePlan.json';
import uk from '@/messages/uk/battlePlan.json';

function keys(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) return [prefix];

    return Object.entries(value).flatMap(([key, child]) =>
        keys(child, prefix ? `${prefix}.${key}` : key)
    );
}

describe('battlePlan messages', () => {
    it('uk and en have the same keys', () => {
        expect(keys(en).sort()).toEqual(keys(uk).sort());
    });
});
