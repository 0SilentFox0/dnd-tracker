import { describe, expect, it } from 'vitest';

import { demoIds } from '@/lib/server/demo/seed/ids';

const leaves = (node: unknown): string[] =>
    typeof node === 'string'
        ? [node]
        : Object.values(node as object).flatMap(leaves);

describe('demoIds', () => {
    it('is deterministic', () => {
        expect(demoIds('a')).toEqual(demoIds('a'));
    });

    it('never shares a value between two campaigns', () => {
        const a = new Set(leaves(demoIds('a')));

        expect(leaves(demoIds('b')).filter((id) => a.has(id))).toEqual([]);
    });

    it('keeps every derived id within the 40-char schema limit', () => {
        const { campaign, ...rest } = demoIds('c'.repeat(25));

        expect(campaign).toHaveLength(25);
        expect(leaves(rest).filter((id) => id.length > 40)).toEqual([]);
    });

    it('derives unique ids per campaign and suffix', () => {
        const { campaign, ...rest } = demoIds('camp-1');

        const all = leaves(rest);

        expect(campaign).toBe('camp-1');
        expect(new Set(all).size).toBe(all.length);
        expect(all.every((id) => id !== 'camp-1')).toBe(true);
    });

    it('differs from the legacy shared-demo ids', () => {
        const ids = leaves(demoIds('example-demo-5e'));

        expect(ids.filter((id) => id.startsWith('demo-'))).toEqual([]);
    });
});
