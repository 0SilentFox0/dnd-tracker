import { describe, expect, it } from 'vitest';

import { sceneOrderOf, sectionNumber } from '@/lib/utils/scenario/numbering';
import type { ScenarioPageSummary } from '@/types/campaign/scenario';

const page = (over: Partial<ScenarioPageSummary>): ScenarioPageSummary => ({
    id: 'x',
    kind: 'scene',
    arc: null,
    title: 'x',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version: 0,
    updatedAt: '',
    ...over,
});

describe('sectionNumber', () => {
    it('joins scene order and 1-based section index', () => {
        expect(sectionNumber(5, 0)).toBe('5.1');
        expect(sectionNumber(1, 11)).toBe('1.12');
    });
});

describe('sceneOrderOf', () => {
    const pages = [
        page({ id: 'b', arc: 'Two', sortOrder: 2 }),
        page({ id: 'a', arc: 'One', sortOrder: 1 }),
        page({ id: 'c', arc: 'One', sortOrder: 0 }),
        page({ id: 'h', kind: 'hero' }),
        page({ id: 'n', kind: 'note' }),
    ];

    it('follows the global scene order across arcs', () => {
        expect(sceneOrderOf(pages, 'c')).toBe(1);
        expect(sceneOrderOf(pages, 'a')).toBe(2);
        expect(sceneOrderOf(pages, 'b')).toBe(3);
    });

    it('does not number heroes, notes or unknown pages', () => {
        expect(sceneOrderOf(pages, 'h')).toBeNull();
        expect(sceneOrderOf(pages, 'n')).toBeNull();
        expect(sceneOrderOf(pages, 'zz')).toBeNull();
    });
});
