'use client';

import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';

import { useIsMac } from '@/lib/hooks/common';
import { hotkeyLabel } from '@/lib/utils/common/browser/hotkey';
import type { CalloutKind } from '@/types/campaign/scenario';

/** What the open cell has under the caret, and a way to act on it. */
export function useToolbar(editor: Editor | null) {
    const mac = useIsMac();

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e && {
                bold: e.isActive('bold'),
                italic: e.isActive('italic'),
                secret: e.isActive('secret'),
                acquaintance: e.isActive('mention', { type: 'acquaintance' }),
                h3: e.isActive('heading', { level: 3 }),
                list: e.isActive('bulletList'),
                read: e.isActive('readAloud'),
                say: e.isActive('say'),
                callout: e.isActive('callout'),
                calloutKind:
                    (e.getAttributes('callout').kind as
                        | CalloutKind
                        | undefined) ?? 'event',
                calloutTag: String(e.getAttributes('callout').tag ?? ''),
                canUndo: e.can().undo(),
                canRedo: e.can().redo(),
            },
    });

    return {
        state,
        mac,
        off: !editor || !state,
        hotkey: (chord: string) => hotkeyLabel(chord, mac),
        run: (fn: (e: Editor) => void) => {
            if (editor) fn(editor);
        },
    };
}

export type Toolbar = ReturnType<typeof useToolbar>;
