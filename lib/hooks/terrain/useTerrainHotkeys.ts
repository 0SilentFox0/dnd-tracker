import type { RefObject } from 'react';

import type { TerrainToolDef } from './editor-types';
import { useEditorKeys } from './useEditorKeys';
import type { TerrainWorkbench } from './useTerrainWorkbench';

const SIZE_STEP = 1.2;

interface Args {
    rootRef: RefObject<HTMLElement | null>;
    workbench: TerrainWorkbench;
    tools: readonly Pick<TerrainToolDef, 'id' | 'hotkey'>[];
    /** Runs before the core keys; returning true swallows the key. */
    onKey?: (e: KeyboardEvent, api: TerrainWorkbench['editor']['api']) => boolean;
    on: {
        help(): void;
        /** Omit when the mode has no style panel. */
        style?(): void;
    };
}

/** Keys of the editor. While a save holds it, only the view can change. */
export function useTerrainHotkeys({ rootRef, workbench, tools, onKey, on }: Args) {
    const { editor, viewport, session, history, requestClose } = workbench;

    const viewKey = (key: string) => {
        if (key === '0') viewport.fit();
        else if (key === '1') viewport.actual();
        else return false;

        return true;
    };

    const editKey = (key: string) => {
        const tool = tools.find(({ hotkey }) => hotkey.toLowerCase() === key);

        const { size } = editor.brush;

        if (tool) editor.setTool(tool.id);
        else if (key === 'y' && on.style) on.style();
        else if (key === '?') on.help();
        else if (key === '[') editor.setBrush({ size: size / SIZE_STEP });
        else if (key === ']') editor.setBrush({ size: size * SIZE_STEP });
        else return viewKey(key);

        return true;
    };

    useEditorKeys({
        rootRef,
        handle: (e) => {
            const key = e.key.toLowerCase();

            const modified = e.metaKey || e.ctrlKey || e.altKey;

            if (session.busy) return !modified && (viewKey(key) || key === 'escape');

            if (onKey?.(e, editor.api)) return true;

            if (key === 'escape') {
                void requestClose();

                return true;
            }

            if ((e.metaKey || e.ctrlKey) && key === 'z') {
                e.preventDefault();

                if (e.shiftKey) history.redo();
                else history.undo();

                return true;
            }

            return !modified && editKey(key);
        },
    });
}
