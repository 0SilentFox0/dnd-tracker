'use client';

import { useMemo } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';

import { TableToolbar } from './TableToolbar';
import { replaceTableNode } from './write-back';

import { buildExtensions } from '@/components/scenario/editor/rich-text/extensions';

const noMentions = async () => [];

export function LocationTableModalEditor({
    table,
    source,
}: {
    table: JSONContent;
    source: { editor: Editor; getPos: () => number | undefined };
}) {
    const extensions = useMemo(() => buildExtensions(noMentions), []);

    const editor = useEditor({
        extensions,
        content: { type: 'doc', content: [table] },
        immediatelyRender: false,
        editorProps: { attributes: { class: 'sb-editor' } },
        onUpdate: ({ editor: mini }) => {
            const pos = source.getPos();

            const next = mini.getJSON().content?.[0];

            if (pos !== undefined && next)
                replaceTableNode(source.editor, pos, next);
        },
    });

    return (
        <div className="loc-modal-editor space-y-2">
            <div className="sticky top-0 z-10 bg-hud-panel">
                <TableToolbar editor={editor} always />
            </div>
            <EditorContent editor={editor} />
        </div>
    );
}
