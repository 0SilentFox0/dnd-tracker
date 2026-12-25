import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    collectUnboundedLists,
    type UnboundedExempt,
    unboundedLists,
    unboundedProblems,
} from './helpers/unbounded-lists';

const exempt: UnboundedExempt[] = JSON.parse(
    fs.readFileSync(
        path.resolve(__dirname, '../../ratchets/unbounded-lists-exempt.json'),
        'utf8'
    )
);

describe('lists of a schema have a limit', () => {
    it('no file has a bare list past its exempt entry and no entry is stale', () => {
        expect(unboundedProblems(collectUnboundedLists(), exempt)).toEqual([]);
    });

    it.each([
        'z.array(z.string())',
        'z.array(z.string()).min(1).default([])',
        'z\n.array(z.object({ a: z.array(z.string()).max(2) }))\n.optional()',
        'idSchema.array()',
        'z.array(z.string()).refine((l) => l.length < 9)',
        'z.record(z.string(), z.number())',
        'z.record(z.string(), z.number()).refine((r) => Object.keys(r).length < 9)',
        'z.partialRecord(kind, z.number())',
        'z.set(z.string())',
        'z.map(z.string(), z.number())',
    ])('finds %s', (code) => {
        expect(unboundedLists(`const s = ${code};`)).toHaveLength(1);
    });

    it.each([
        'z.array(z.string()).max(9)',
        'z.array(z.string()).min(1).max(9).optional()',
        'z.array(z.string()).length(3)',
        'idSchema.array().max(9)',
        "z.record(z.enum(['a', 'b']), z.number())",
        "z.partialRecord(z.enum(['a', 'b']), z.number())",
        'boundedRecord(z.number(), 9)',
        'z.tuple([z.string(), z.string()])',
        'buffer.array(1)',
    ])('passes %s', (code) => {
        expect(unboundedLists(`const s = z.object({ a: ${code} });`)).toEqual(
            []
        );
    });

    it('reports growth, a stale entry and an entry without a reason', () => {
        expect(unboundedProblems({ 'a.ts': [3] }, [])[0]).toContain('a.ts:3');
        expect(
            unboundedProblems({ 'a.ts': [3, 4] }, [
                { file: 'a.ts', count: 1, reason: 'stored' },
            ])
        ).toHaveLength(1);
        expect(
            unboundedProblems({}, [
                { file: 'a.ts', count: 1, reason: 'stored' },
            ])
        ).toEqual(['lower the entry: a.ts']);
        expect(
            unboundedProblems({ 'a.ts': [3] }, [
                { file: 'a.ts', count: 1, reason: ' ' },
            ])
        ).toEqual(['no reason: a.ts']);
    });
});
