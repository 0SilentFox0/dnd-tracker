'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

import type { LayoutEditorOf } from './useLayoutEditor';

import { chordBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import type { HudDirection } from '@/lib/utils/common/hud-layout';

/** Block keys work from the page itself, the stage and the layer list */
const SCOPE = '[data-ie-keys]';

const ARROWS: Record<string, HudDirection> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
};

const subscribe = () => () => {};

const isMac = () => /Mac|iP(hone|ad)/.test(navigator.platform);

/** The chords as the tooltips name them */
export function useShortcutLabels() {
    const mac = useSyncExternalStore(subscribe, isMac, () => false);

    return mac
        ? { undo: '⌘Z', redo: '⇧⌘Z', save: '⌘S' }
        : { undo: 'Ctrl+Z', redo: 'Ctrl+Y', save: 'Ctrl+S' };
}

export function useEditorShortcuts<Id extends string>(
    editor: LayoutEditorOf<Id>,
    /** false while the stage is shown without its controls */
    editing: boolean
) {
    const handle = (e: KeyboardEvent) => {
        if (e.defaultPrevented || e.altKey) return;

        const { edit, save, selected, view, draft, def } = editor;

        if (e.ctrlKey || e.metaKey) {
            // the codes, so that any keyboard language works
            if (e.code === 'KeyS') {
                e.preventDefault();

                if (!chordBlocked(e) && !e.repeat) void save.run();
            } else if (
                (e.code === 'KeyZ' || e.code === 'KeyY') &&
                !chordBlocked(e)
            ) {
                e.preventDefault();

                if (e.code === 'KeyY' || e.shiftKey) edit.redo();
                else edit.undo();
            }

            return;
        }

        if (!editing || chordBlocked(e)) return;

        if (e.key === 'Escape') {
            if (!selected.id) return;

            e.preventDefault();
            selected.select(null);

            return;
        }

        const target = e.target as HTMLElement;

        const arrow = ARROWS[e.key];

        const remove = e.key === 'Delete' || e.key === 'Backspace';

        if (!arrow && !remove) return;

        if (target !== document.body && !target.closest(SCOPE)) return;

        const focused = target.closest<HTMLElement>('[data-key]')?.dataset.key;

        const id = def.hud
            .seenBy(draft.blocks, view.viewer)
            .find((key) => key === (focused ?? selected.id));

        if (!id) return;

        e.preventDefault();
        selected.select(id);

        if (remove) {
            if (draft.blocks[id]) edit.toggle(id, false);
        } else if (!draft.blocks[id]) return;
        else if (e.shiftKey) edit.grow(arrow, id);
        else edit.nudge(arrow, id);
    };

    const latest = useRef(handle);

    useEffect(() => {
        latest.current = handle;
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => latest.current(e);

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);
}
