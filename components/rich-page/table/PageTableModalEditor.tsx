'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';

import { TableToolbar } from './TableToolbar';
import { replaceTableNode } from './write-back';

import { buildExtensions } from '@/components/scenario/editor/rich-text/extensions';
import { normalizeOnMount } from '@/components/scenario/editor/rich-text/normalize-on-mount';

const noMentions = async () => [];

const WRITE_BACK_MS = 400;

export function PageTableModalEditor({
    table,
    source,
}: {
    table: JSONContent;
    source: { editor: Editor; getPos: () => number | undefined };
}) {
    const extensions = useMemo(() => buildExtensions(noMentions), []);

    const pending = useRef<{ next: JSONContent; timer: number } | null>(null);

    const sourceRef = useRef(source);

    useEffect(() => {
        sourceRef.current = source;
    });

    const flush = useCallback(() => {
        const job = pending.current;

        if (!job) return;

        window.clearTimeout(job.timer);
        pending.current = null;

        const { editor: main, getPos } = sourceRef.current;

        const pos = getPos();

        if (pos !== undefined) replaceTableNode(main, pos, job.next);
    }, []);

    useEffect(() => flush, [flush]);

    const editor = useEditor({
        extensions,
        content: { type: 'doc', content: [table] },
        immediatelyRender: false,
        editorProps: { attributes: { class: 'sb-editor' } },
        onMount: normalizeOnMount,
        onUpdate: ({ editor: mini }) => {
            const next = mini.getJSON().content?.[0];

            if (!next) return;

            if (pending.current) window.clearTimeout(pending.current.timer);

            pending.current = {
                next,
                timer: window.setTimeout(flush, WRITE_BACK_MS),
            };
        },
    });

    return (
        <div className="loc-modal-editor space-y-2">
            <div className="sticky top-0 z-10 bg-hud-panel">
                <TableToolbar editor={editor} />
            </div>
            <EditorContent editor={editor} />
        </div>
    );
}
