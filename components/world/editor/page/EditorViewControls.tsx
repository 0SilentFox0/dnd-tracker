'use client';

import { useCallback } from 'react';

import type { EditorPage } from './types';

import { ViewControlsStrip } from '@/components/world/editor/ViewControlsStrip';
import { modeOfHotkey, useViewHotkeys, type useWorldLists, type ViewHotkey } from '@/lib/hooks/world';

export function EditorViewControls({
    page,
    treeShown,
    lists,
    layout,
}: {
    page: EditorPage;
    treeShown: boolean;
    lists: ReturnType<typeof useWorldLists>;
    layout: { open: boolean; set(open: boolean): void };
}) {
    const { editor } = page;

    const { eyes, mode } = editor.tools;

    const { layers } = editor;

    const { heroes } = editor.data.roster;

    const { changeEyes } = editor.actions;

    const canLayers = mode.value === 'build' && !eyes.asHeroId;

    const run = useCallback(
        (key: ViewHotkey) => {
            const next = modeOfHotkey(key);

            if (next) mode.set(next);
            else if (key === 'tree') lists.tree.set(!lists.tree.open);
            else if (key === 'layers') {
                if (canLayers) lists.layers.set(!lists.layers.open);
            } else if (heroes.length) {
                const ids = [null, ...heroes.map((h) => h.id)];

                changeEyes(ids[(ids.indexOf(eyes.asHeroId) + 1) % ids.length]);
            }
        },
        [
            mode,
            lists,
            canLayers,
            heroes,
            changeEyes,
            eyes.asHeroId,
        ]
    );

    useViewHotkeys(true, run);

    return (
        <ViewControlsStrip
            layout={layout}
            mode={mode}
            tree={{
                active: treeShown,
                toggle: () => lists.tree.set(!treeShown),
            }}
            layers={
                canLayers
                    ? {
                          active: layers.panel.open,
                          toggle: () => lists.layers.set(!layers.panel.open),
                      }
                    : null
            }
            eyes={{ heroes, value: eyes.asHeroId, change: changeEyes }}
        />
    );
}
