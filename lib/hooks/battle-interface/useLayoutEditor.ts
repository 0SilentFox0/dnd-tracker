'use client';

import { useState } from 'react';

import { useLayoutDraft } from './useLayoutDraft';
import { useLayoutSave } from './useLayoutSave';

import { HUD_DEFAULT_BLOCKS, HUD_PRESETS } from '@/lib/constants/battle/hud';
import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';
import {
    draftOf,
    orderedActions,
    planMove,
    resizeBlock,
    resolveHud,
    toggleBlock,
    zoneStates,
} from '@/lib/utils/battle/hud-layout';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    HudBlockId,
    HudBlocks,
    HudPresetKey,
    HudSize,
    HudViewer,
    HudZone,
} from '@/types/battle/interface';

const DEFAULT_SCREEN: HudSize = { w: 1920, h: 1080 };

export function useLayoutEditor(campaignId: string) {
    const draft = useLayoutDraft(campaignId);

    const save = useLayoutSave(campaignId, draft);

    const [viewer, setViewer] = useState<HudViewer>('dm');

    const [screen, setScreen] = useState<HudSize>(DEFAULT_SCREEN);

    const [selectedId, select] = useState<HudBlockId | null>(null);

    const { current, unsaved } = draft;

    const blocks = current.blocks ?? HUD_DEFAULT_BLOCKS;

    useUnsavedChangesGuard(!!unsaved);

    // a change that changes nothing must not switch the grid on
    const applyBlocks = (next: HudBlocks) => {
        if (!jsonEqual(next, blocks))
            draft.apply({ ...current, blocks: next });
    };

    return {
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
            resolved: resolveHud(blocks, viewer, screen),
            ...zoneStates(blocks, selectedId),
        },
        selected: { id: selectedId, select },
        edit: {
            move(z: HudZone) {
                const plan = selectedId && planMove(blocks, selectedId, z);

                if (plan) applyBlocks(plan.blocks);
            },
            resize(size: HudSize) {
                if (selectedId)
                    applyBlocks(resizeBlock(blocks, selectedId, size));
            },
            toggle(id: HudBlockId, on: boolean) {
                const next = toggleBlock(blocks, id, on);

                if (next) applyBlocks(next);
            },
            preset(preset: HudPresetKey) {
                draft.apply(
                    preset === 'standard'
                        ? draftOf(null)
                        : { ...current, blocks: HUD_PRESETS[preset] }
                );
            },
            order(ids: string[]) {
                draft.apply({ ...current, actions: orderedActions(ids) });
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

export type LayoutEditor = ReturnType<typeof useLayoutEditor>;
