import { getSchema } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { describe, expect, it } from 'vitest';

import { splitHeadingTransaction } from '../split-heading';

const schema = getSchema([StarterKit]);

const t = (text: string, marks: string[] = []) =>
    schema.text(
        text,
        marks.map((m) => schema.marks[m].create())
    );

const br = () => schema.nodes.hardBreak.create();

const para = (...c: PmNode[]) => schema.nodes.paragraph.create(null, c);

const doc = (...blocks: PmNode[]) => schema.nodes.doc.create(null, blocks);

const shape = (d: PmNode) =>
    d.content.content.map((n) =>
        n.type.name === 'heading'
            ? `h${n.attrs.level}:${n.textContent}`
            : `p:${n.content.content.map((c) => (c.type.name === 'hardBreak' ? '⏎' : c.text)).join('')}`
    );

const run = (d: PmNode, from: number, to = from) => {
    const state = EditorState.create({
        doc: d,
        selection: TextSelection.create(d, from, to),
    });

    return splitHeadingTransaction(state);
};

describe('splitHeadingTransaction', () => {
    it('turns only the selected word into a heading', () => {
        const d = doc(para(t('one two three')));

        const tr = run(d, 5, 8);

        expect(shape(tr!.doc)).toEqual(['p:one ', 'h3:two', 'p: three']);
    });

    it('turns the current line into a heading and drops edge breaks', () => {
        const d = doc(para(t('a'), br(), t('b'), br(), t('c')));

        // cursor inside "b"
        const tr = run(d, 4);

        expect(shape(tr!.doc)).toEqual(['p:a', 'h3:b', 'p:c']);
    });

    it('handles the first and last line', () => {
        const d = doc(para(t('a'), br(), t('b')));

        expect(shape(run(d, 1)!.doc)).toEqual(['h3:a', 'p:b']);
        expect(shape(run(d, 4)!.doc)).toEqual(['p:a', 'h3:b']);
    });

    it('keeps marks inside the new heading', () => {
        const d = doc(para(t('x '), t('bold', ['bold']), t(' y')));

        const tr = run(d, 3, 7)!;

        const heading = tr.doc.child(1);

        expect(heading.type.name).toBe('heading');
        expect(heading.firstChild?.marks.map((m) => m.type.name)).toEqual([
            'bold',
        ]);
    });

    it('is one transaction and selects the heading text', () => {
        const d = doc(para(t('one two three')));

        const tr = run(d, 5, 8)!;

        expect(tr.docChanged).toBe(true);
        expect(
            tr.doc.textBetween(tr.selection.from, tr.selection.to)
        ).toBe('two');
    });

    it('falls back for a whole-block selection, a break-free cursor and headings', () => {
        const d = doc(para(t('whole')));

        expect(run(d, 1, 6)).toBeNull();
        expect(run(d, 3)).toBeNull();

        const h = doc(schema.nodes.heading.create({ level: 3 }, t('title')));

        expect(run(h, 2, 4)).toBeNull();
    });

    it('works in a list item where a heading is allowed and falls back where not', () => {
        const d = doc(
            schema.nodes.bulletList.create(null, [
                schema.nodes.listItem.create(null, [
                    para(t('first')),
                    para(t('aa bb')),
                ]),
            ])
        );

        // second paragraph "aa bb": text starts at 10
        const tr = run(d, 13, 15)!;

        expect(tr.doc.firstChild?.firstChild?.childCount).toBe(3);

        // a list item's first child must stay a paragraph
        expect(run(d, 4, 6)).toBeNull();
    });
});
