import { describe, expect, it } from 'vitest';

import { canMergeVersion } from '@/lib/utils/rules-history/merge-window';

const now = new Date('2026-12-26T12:00:00Z');

const ago = (ms: number) => new Date(now.getTime() - ms);

const last: Parameters<typeof canMergeVersion>[0] = {
    source: 'dm',
    authorId: 'u1',
    createdAt: ago(60_000),
    changed: ['criticals.critOn'],
};

const next: Parameters<typeof canMergeVersion>[1] = {
    source: 'dm',
    authorId: 'u1',
    changed: ['criticals.effects'],
};

const merges = (
    a: Partial<typeof last> = {},
    b: Partial<Parameters<typeof canMergeVersion>[1]> = {}
) => canMergeVersion({ ...last, ...a }, { ...next, ...b }, now);

describe('canMergeVersion', () => {
    it('merges a second edit of the same DM within the window', () => {
        expect(merges()).toBe(true);
        expect(merges({ createdAt: ago(5 * 60_000 - 1) })).toBe(true);
    });

    it('closes the window at exactly five minutes', () => {
        expect(merges({ createdAt: ago(5 * 60_000) })).toBe(false);
    });

    it('does not merge another author or an unknown one', () => {
        expect(merges({ authorId: 'u2' })).toBe(false);
        expect(merges({ authorId: null }, { authorId: null })).toBe(false);
    });

    it('merges only form edits', () => {
        expect(merges({}, { source: 'assistant' })).toBe(false);
        expect(merges({ source: 'assistant' })).toBe(false);
        expect(merges({ source: 'rollback' })).toBe(false);
    });

    it('never merges a change of the system on either side', () => {
        expect(merges({ changed: ['system.modules'] })).toBe(false);
        expect(merges({}, { changed: ['system.key'] })).toBe(false);
    });
});
