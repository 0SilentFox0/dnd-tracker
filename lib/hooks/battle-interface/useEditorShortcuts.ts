'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { LayoutEditorOf } from './useLayoutEditor';

import {
    chordBlocked,
    underDialog,
} from '@/lib/hooks/common/input/shortcut-guard';
import { useEscape } from '@/lib/hooks/common/input/useEscape';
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

/** Saves on the next render, which has what a field committed on blur */
function useSaveSoon(save: () => unknown) {
    const [asked, setAsked] = useState(0);

    const latest = useRef(save);

    useEffect(() => {
        latest.current = save;
    });

    useEffect(() => {
        if (asked) void latest.current();
    }, [asked]);

    return () => setAsked((n) => n + 1);
}

export function useEditorShortcuts<Id extends string>(
    editor: LayoutEditorOf<Id>,
    /** false while the stage is shown without its controls */
    editing: boolean
) {
    const saveSoon = useSaveSoon(editor.save.run);

    const handle = (e: KeyboardEvent) => {
        if (e.defaultPrevented || e.altKey) return;

        const { edit, save, selected, view, draft, def } = editor;

        if (e.ctrlKey || e.metaKey) {
            // the codes, so that any keyboard language works
            if (e.code === 'KeyS') {
                e.preventDefault();

                if (e.repeat || underDialog()) return;

                if (e.target instanceof HTMLInputElement) {
                    e.target.blur();
                    saveSoon();
                } else void save.run();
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

        const target = e.target as HTMLElement;

        const arrow = ARROWS[e.key];

        const remove = e.key === 'Delete' || e.key === 'Backspace';

        // the dragged button must stay mounted to get its pointerup
        if ((!arrow && !remove) || editor.dragging) return;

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

    useEscape(
        editing && !!editor.selected.id,
        (e) => {
            if (e.altKey || e.ctrlKey || e.metaKey || chordBlocked(e)) return;

            e.preventDefault();
            editor.selected.select(null);
        },
        { target: 'window', preventDefault: false }
    );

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
