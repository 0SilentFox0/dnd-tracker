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

    it('scopes every id except the campaign itself to the campaign', () => {
        const { campaign, ...rest } = demoIds('camp-1');

        expect(campaign).toBe('camp-1');
        expect(leaves(rest).every((id) => id.startsWith('camp-1:'))).toBe(true);
    });

    it('differs from the legacy shared-demo ids', () => {
        const ids = leaves(demoIds('example-demo-5e'));

        expect(ids).not.toContain('demo-bell-scene');
        expect(ids.filter((id) => !id.startsWith('example-demo-5e'))).toEqual(
            []
        );
    });
});
