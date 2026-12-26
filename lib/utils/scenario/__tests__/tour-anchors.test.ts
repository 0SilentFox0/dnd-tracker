import { describe, expect, it } from 'vitest';

import { tourAnchors } from '@/lib/utils/scenario/tour-anchors';
import type {
    RichDoc,
    ScenarioRow,
    ScenarioSection,
} from '@/types/campaign/scenario';

const doc = (text = ''): RichDoc => ({
    type: 'doc',
    content: text
        ? [{ type: 'paragraph', content: [{ type: 'text', text }] }]
        : [],
});

const row = (id: string, over: Partial<ScenarioRow> = {}): ScenarioRow => ({
    id,
    story: doc('story'),
    notes: doc(),
    ...over,
});

const section = (
    id: string,
    rows: ScenarioRow[],
    over: Partial<ScenarioSection> = {}
): ScenarioSection => ({ id, title: id, played: false, rows, ...over });

const all = { section: () => true, bindings: true, notes: () => true };

describe('tourAnchors', () => {
    it('points at the first section, binding and notes', () => {
        const sections = [
            section('a', [row('a1'), row('a2', { battleId: 'b' })]),
            section('b', [row('b1', { notes: doc('hint') })], { trackId: 't' }),
        ];

        expect(tourAnchors(sections, all)).toEqual({
            section: 'a',
            bindings: { on: 'row', id: 'a2' },
            notesRow: 'b1',
        });
    });

    it('prefers the section head over the rows of the same section', () => {
        const sections = [
            section('a', [row('a1', { battleId: 'b' })], { trackId: 't' }),
        ];

        expect(tourAnchors(sections, all).bindings).toEqual({
            on: 'section',
            id: 'a',
        });
    });

    it('skips folded sections, hidden notes and a page that is not played', () => {
        const sections = [
            section('a', [row('a1', { battleId: 'b', notes: doc('x') })]),
            section('b', [
                row('b1', { battleId: 'b', notes: doc('x') }),
                row('b2', { notes: doc('x') }),
            ]),
        ];

        expect(
            tourAnchors(sections, {
                section: (s) => s.id !== 'a',
                bindings: false,
                notes: (id) => id !== 'b1',
            })
        ).toEqual({ section: 'b', notesRow: 'b2' });
    });

    it('has nothing to point at on an empty page', () => {
        expect(tourAnchors([], all).section).toBeUndefined();
    });
});
