// @vitest-environment happy-dom
import { useEffect, useState } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RichTextEditor } from '@/components/scenario/editor/rich-text/RichTextEditor';
import type { RichDoc, RichNode } from '@/types/campaign/scenario';

afterEach(cleanup);

const doc = (...content: RichNode[]): RichDoc => ({
    type: 'doc',
    content: [{ type: 'paragraph', content }],
});

describe('RichTextEditor external doc updates', () => {
    it('keeps the caret near its place when the doc is replaced', async () => {
        let editor: Editor | null = null;

        const props = {
            onChange: () => {},
            onReady: (e: Editor | null) => {
                editor = e;
            },
            mentions: { search: async () => [], autoIndex: null },
            label: 'story',
        };

        const before = doc({ type: 'text', text: 'Zehir went home to rest' });

        const { rerender } = render(<RichTextEditor doc={before} {...props} />);

        await waitFor(() => expect(editor).not.toBeNull());

        const e = editor as unknown as Editor;

        e.commands.setTextSelection(12);

        rerender(
            <RichTextEditor
                doc={doc(
                    {
                        type: 'mention',
                        attrs: { id: 'c1', label: 'Zehir', type: 'character' },
                    },
                    { type: 'text', text: ' went home to rest' }
                )}
                {...props}
            />
        );

        await waitFor(() =>
            expect(e.state.doc.firstChild?.firstChild?.type.name).toBe(
                'mention'
            )
        );
        expect(e.state.selection.from).toBe(8);
    });

    it('keeps the caret right after a hard break', async () => {
        let editor: Editor | null = null;

        const props = {
            onChange: () => {},
            onReady: (e: Editor | null) => {
                editor = e;
            },
            mentions: { search: async () => [], autoIndex: null },
            label: 'story',
        };

        const content = doc(
            { type: 'text', text: 'abc' },
            { type: 'hardBreak' },
            { type: 'text', text: 'def' }
        );

        const { rerender } = render(
            <RichTextEditor doc={content} {...props} />
        );

        await waitFor(() => expect(editor).not.toBeNull());

        const e = editor as unknown as Editor;

        e.commands.setTextSelection(5);

        rerender(
            <RichTextEditor
                doc={doc(
                    { type: 'text', text: 'abc' },
                    { type: 'hardBreak' },
                    { type: 'text', text: 'deff' }
                )}
                {...props}
            />
        );

        await waitFor(() => expect(e.state.doc.textContent).toBe('abcdeff'));
        expect(e.state.selection.from).toBe(5);
    });
});

describe('RichTextEditor typing', () => {
    const mount = async (start: RichDoc) => {
        const seen: {
            editor: Editor | null;
            doc: RichDoc;
            replace: (doc: RichDoc) => void;
        } = { editor: null, doc: start, replace: () => {} };

        const onReady = (e: Editor | null) => {
            seen.editor = e;
        };

        const mentions = { search: async () => [], autoIndex: null };

        function Cell() {
            const [value, setValue] = useState(start);

            useEffect(() => {
                Object.assign(seen, { doc: value, replace: setValue });
            }, [value]);

            return (
                <RichTextEditor
                    doc={value}
                    onChange={setValue}
                    onReady={onReady}
                    mentions={mentions}
                    label="story"
                />
            );
        }

        render(<Cell />);
        await waitFor(() => expect(seen.editor).not.toBeNull());

        const editor = seen.editor as unknown as Editor;

        const type = (text: string) =>
            act(async () => void editor.commands.insertContent(text));

        return { seen, editor, type };
    };

    it('keeps the caret and the undo history while the text comes back', async () => {
        const { seen, editor, type } = await mount(
            doc({ type: 'text', text: 'Zehir rests' })
        );

        const compared = vi.spyOn(editor, 'getJSON');

        act(() => void editor.commands.setTextSelection(6));
        await type(',');
        await type('!');

        expect(editor.getText()).toBe('Zehir,! rests');
        expect(editor.state.selection.from).toBe(8);
        expect(seen.doc).toEqual(editor.getJSON());
        // one per keystroke for the draft and the line above; none to compare the echo
        expect(compared).toHaveBeenCalledTimes(3);

        await act(async () => void editor.commands.undo());
        expect(editor.getText()).toBe('Zehir rests');
        await act(async () => void editor.commands.redo());
        expect(editor.getText()).toBe('Zehir,! rests');
    });

    it('takes a doc from outside after typing, an earlier own one included', async () => {
        const { seen, editor, type } = await mount(
            doc({ type: 'text', text: 'mine' })
        );

        await type('!');

        const typed = seen.doc;

        await act(async () =>
            seen.replace(doc({ type: 'text', text: 'theirs' }))
        );
        expect(editor.getText()).toBe('theirs');

        await act(async () => seen.replace(typed));
        expect(editor.getText()).toBe('mine!');
    });
});

describe('RichTextEditor opening a doc', () => {
    const listDoc: RichDoc = {
        type: 'doc',
        content: [
            {
                type: 'bulletList',
                content: [
                    {
                        type: 'listItem',
                        content: [
                            {
                                type: 'paragraph',
                                content: [{ type: 'text', text: 'rumour' }],
                            },
                        ],
                    },
                ],
            },
        ],
    };

    const open = async () => {
        const seen: { editor: Editor | null } = { editor: null };

        const onChange = vi.fn<(doc: RichDoc) => void>();

        render(
            <RichTextEditor
                doc={listDoc}
                onChange={onChange}
                onReady={(e) => {
                    seen.editor = e;
                }}
                mentions={{ search: async () => [], autoIndex: null }}
                label="story"
            />
        );

        await waitFor(() => expect(seen.editor?.isInitialized).toBe(true));

        return { editor: seen.editor as unknown as Editor, onChange };
    };

    it('reports nothing for the paragraph added after a closing list', async () => {
        const { editor, onChange } = await open();

        await act(async () => void editor.commands.focus('start'));
        await act(async () => void editor.commands.setTextSelection(4));
        await act(async () => void editor.commands.undo());

        expect(editor.state.doc.lastChild?.type.name).toBe('paragraph');
        expect(onChange).not.toHaveBeenCalled();
    });

    it('reports the first real edit and its undo', async () => {
        const { editor, onChange } = await open();

        await act(async () => void editor.commands.insertContentAt(3, 'a '));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.lastCall?.[0]).toEqual(editor.getJSON());

        await act(async () => void editor.commands.undo());
        expect(onChange).toHaveBeenCalledTimes(2);
    });

    it('reports a picture put in and a toolbar command', async () => {
        const { editor, onChange } = await open();

        await act(
            async () =>
                void editor.commands.insertContent({
                    type: 'image',
                    attrs: { src: '/a.webp', alt: 'a', caption: null },
                })
        );
        // the picture stays selected, a list command needs a caret in text
        await act(async () => void editor.commands.focus('end'));
        await act(async () => void editor.commands.toggleOrderedList());

        expect(onChange).toHaveBeenCalledTimes(2);
    });
});
