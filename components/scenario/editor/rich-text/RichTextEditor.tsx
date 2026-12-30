'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { AnyExtension, Editor } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';

import { setAutoMentionIndex } from './auto-mention';
import { buildExtensions } from './extensions';
import { setContentKeepingCaret } from './keep-caret';
import { normalizeOnMount } from './normalize-on-mount';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { AutoMentionIndex } from '@/lib/utils/scenario/mentions/auto-mentions';
import type { MentionOption, RichDoc } from '@/types/campaign/scenario';

export type MentionSources = {
    search: (q: string) => Promise<MentionOption[]>;
    autoIndex: AutoMentionIndex | null;
};

export function RichTextEditor({
    doc,
    onChange,
    onReady,
    mentions,
    label,
    tableNode,
}: {
    doc: RichDoc;
    onChange: (doc: RichDoc) => void;
    onReady: (editor: Editor | null) => void;
    mentions: MentionSources;
    label: string;
    tableNode?: AnyExtension;
}) {
    const extensions = useMemo(
        () => buildExtensions(mentions.search, tableNode),
        [mentions.search, tableNode]
    );

    // the doc the editor already holds: the one it was built from or the one it last emitted
    const emitted = useRef<RichDoc | null>(doc);

    const editor = useEditor({
        extensions,
        content: doc,
        immediatelyRender: false,
        autofocus: 'end',
        editorProps: {
            attributes: { 'aria-label': label, class: 'sb-editor' },
        },
        onMount: normalizeOnMount,
        onUpdate: ({ editor: e }) => {
            const next = e.getJSON() as RichDoc;

            emitted.current = next;
            onChange(next);
        },
    });

    // The draft hook retains dirty local content on a remote conflict. A changed
    // doc here is an accepted clean update or an explicit reload by the DM.
    useEffect(() => {
        // what was typed here comes back as the same object; a schema-normalised first doc is no change
        if (doc === emitted.current) return;

        emitted.current = null;

        if (editor && !jsonEqual(editor.getJSON(), doc))
            setContentKeepingCaret(editor, doc);
    }, [editor, doc]);

    useEffect(() => {
        if (editor) setAutoMentionIndex(editor, mentions.autoIndex);
    }, [editor, mentions.autoIndex]);

    useEffect(() => {
        if (!editor) return;

        onReady(editor);

        return () => onReady(null);
    }, [editor, onReady]);

    return <EditorContent editor={editor} />;
}
