'use client';

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';

import { useLayoutDraft } from './useLayoutDraft';
import { useLayoutSave } from './useLayoutSave';

import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';
import type {
    createHudLayout,
    HudBlocksOf,
    HudMargin,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from '@/lib/utils/common/hud-layout';
import {
    orderedIds,
    type ScreenPart,
} from '@/lib/utils/common/hud-layout/screen-draft';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    UiLayout,
    UiScreen,
    UiScreenLayout,
} from '@/types/battle/interface';

const DEFAULT_SCREEN: HudSize = { w: 1920, h: 1080 };

export interface LayoutScreen<Id extends string> {
    key: UiScreen;
    /** this screen's part of the stored layout, and the same part as a save names it */
    read(layout: UiLayout): ScreenPart<Id> | undefined;
    write(part: ScreenPart<Id> | null): UiScreenLayout;
    hud: ReturnType<typeof createHudLayout<Id>>;
    presets: Record<string, HudBlocksOf<Id>>;
    icons: Record<Id, LucideIcon>;
    /** px the page takes from the window */
    frame: HudSize;
    /** the picture under the stage until another is picked */
    backdrop: string;
    /** action ids whose order is part of the layout */
    actions?: readonly string[];
}

export function useLayoutEditor<Id extends string>(
    campaignId: string,
    def: LayoutScreen<Id>
) {
    const { hud } = def;

    const draft = useLayoutDraft<Id>(campaignId, def);

    const save = useLayoutSave<Id>(campaignId, def, draft);

    const [viewer, setViewer] = useState<HudViewer>('dm');

    const [screen, setScreen] = useState<HudSize>(DEFAULT_SCREEN);

    const [selectedId, select] = useState<Id | null>(null);

    /** null until the stage has measured its previews */
    const [openShare, setOpenShare] = useState<number | null>(null);

    const { current, unsaved } = draft;

    const blocks = current.blocks ?? hud.defaults;

    /** what the blocks are laid over */
    const box = { w: screen.w - def.frame.w, h: screen.h - def.frame.h };

    useUnsavedChangesGuard(!!unsaved);

    // a change that changes nothing must not switch the grid on
    const applyBlocks = (next: HudBlocksOf<Id>) => {
        if (!jsonEqual(next, blocks))
            draft.apply({ ...current, blocks: next });
    };

    return {
        def,
        draft: {
            blocks,
            actions: current.actions,
            standard: !current.blocks,
        },
        view: {
            viewer,
            setViewer,
            screen,
            setScreen,
            box,
            /** 0..100 of the screen the drawn blocks leave open */
            openShare,
            setOpenShare,
            resolved: hud.resolveHud(blocks, viewer, box),
            ...hud.zoneStates(blocks, selectedId),
        },
        selected: { id: selectedId, select },
        edit: {
            move(z: HudZone) {
                const plan =
                    selectedId && hud.planMove(blocks, selectedId, z);

                if (plan) applyBlocks(plan.blocks);
            },
            resize(size: HudSize) {
                if (selectedId)
                    applyBlocks(hud.resizeBlock(blocks, selectedId, size));
            },
            toggle(id: Id, on: boolean) {
                const next = hud.toggleBlock(blocks, id, on);

                if (next) applyBlocks(next);
            },
            resetBlock(id: Id) {
                applyBlocks(hud.resetBlock(blocks, id));
            },
            space(id: Id, spacing: { m?: HudMargin; p?: number }) {
                applyBlocks(hud.spaceBlock(blocks, id, spacing));
            },
            style(id: Id, style: HudStyle) {
                applyBlocks(hud.styleBlock(blocks, id, style));
            },
            lock(id: Id, on: boolean) {
                applyBlocks(hud.lockBlock(blocks, id, on));
            },
            /** a key outside `presets` is «standard» */
            preset(preset: string) {
                draft.apply(
                    Object.hasOwn(def.presets, preset)
                        ? { ...current, blocks: def.presets[preset] }
                        : draft.standard()
                );
            },
            order(ids: string[]) {
                draft.apply({
                    ...current,
                    actions: orderedIds(def.actions ?? [], ids),
                });
            },
            undo: draft.undo,
            redo: draft.redo,
            canUndo: draft.canUndo,
            canRedo: draft.canRedo,
        },
        save: {
            run: async () => {
                if (unsaved) await save.run(unsaved.layout, unsaved.base);
            },
            dirty: !!unsaved,
            pending: save.pending,
        },
    };
}

export type LayoutEditorOf<Id extends string> = ReturnType<
    typeof useLayoutEditor<Id>
>;
