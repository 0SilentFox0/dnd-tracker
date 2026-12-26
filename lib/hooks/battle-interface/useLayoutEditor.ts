'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { uiLayoutKeys } from './keys';
import { useUiLayout } from './useUiLayout';

import { getUiLayout, saveUiLayout } from '@/lib/api/battle-interface';
import {
    HUD_BLOCKS,
    HUD_DEFAULT_BLOCKS,
    HUD_PRESETS,
    HUD_ZONES,
    ORDERABLE_ACTIONS,
} from '@/lib/constants/battle/hud';
import { useNotify } from '@/lib/hooks/common/confirm/useNotify';
import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';
import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import { useDocumentSave } from '@/lib/hooks/common/save/useDocumentSave';
import { useSingleFlight } from '@/lib/hooks/common/useSingleFlight';
import {
    orderTiles,
    planMove,
    resizeBlock,
    type ResolvedHud,
    resolveHud,
    toggleBlock,
} from '@/lib/utils/battle/hud-layout';
import { errorMessage } from '@/lib/utils/common/error-message';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    HudBlockId,
    HudBlocks,
    HudPresetKey,
    HudSize,
    HudViewer,
    HudZone,
    UiLayout,
    UiLayoutView,
} from '@/types/battle/interface';

export type ZoneState = 'free' | 'swap' | 'busy' | 'foreign';

interface Draft {
    /** null = the standard screen, nothing about the blocks is stored */
    blocks: HudBlocks | null;
    actions: readonly string[];
}

const DEFAULT_SCREEN: HudSize = { w: 1920, h: 1080 };

const UNDO_LIMIT = 50;

const orderedActions = (order?: readonly string[]) =>
    orderTiles(
        ORDERABLE_ACTIONS.map((id) => ({ id })),
        order
    ).map(({ id }) => id);

const draftOf = (layout: UiLayout | null): Draft => ({
    blocks: layout?.battle?.blocks ?? null,
    actions: orderedActions(layout?.battle?.actions),
});

function layoutOf({ blocks, actions }: Draft): UiLayout | null {
    const reordered = !jsonEqual(actions, ORDERABLE_ACTIONS);

    if (!blocks && !reordered) return null;

    return {
        v: 1,
        battle: {
            ...(blocks && { blocks }),
            ...(reordered && { actions: [...actions] }),
        },
    };
}

export function useLayoutEditor(campaignId: string) {
    const t = useTranslations('battleInterface');

    const queryClient = useQueryClient();

    const stored = useUiLayout(campaignId);

    // `base` is the version the edits started from: a save over a newer one is a conflict
    const [edited, setEdited] = useState<(Draft & { base: number }) | null>(
        null
    );

    const [viewer, setViewer] = useState<HudViewer>('dm');

    const [screen, setScreen] = useState<HudSize>(DEFAULT_SCREEN);

    const [selectedId, select] = useState<HudBlockId | null>(null);

    const [pending, setPending] = useState(false);

    const history = useUndoStack<Draft>({ limit: UNDO_LIMIT });

    const current: Draft = edited ?? draftOf(stored.layout);

    const blocks = current.blocks ?? HUD_DEFAULT_BLOCKS;

    const dirty =
        !!edited &&
        !jsonEqual(layoutOf(edited), layoutOf(draftOf(stored.layout)));

    useUnsavedChangesGuard(dirty);

    const show = ({ blocks, actions }: Draft) =>
        setEdited({ blocks, actions, base: edited?.base ?? stored.version });

    const apply = (next: Draft) => {
        if (jsonEqual(next, { blocks: current.blocks, actions: current.actions }))
            return;

        history.push({ blocks: current.blocks, actions: current.actions });
        show(next);
    };

    const applyBlocks = (next: HudBlocks) => {
        if (!jsonEqual(next, blocks)) apply({ ...current, blocks: next });
    };

    const step = (take: (now: Draft) => Draft | undefined) => {
        const next = take({
            blocks: current.blocks,
            actions: current.actions,
        });

        if (next) show(next);
    };

    const zones = {} as Record<HudZone, ZoneState>;

    const swaps: Partial<Record<HudZone, HudBlockId>> = {};

    for (const z of Object.keys(HUD_ZONES) as HudZone[]) {
        const allowed =
            selectedId &&
            blocks[selectedId] &&
            HUD_BLOCKS[selectedId].zones.includes(z);

        if (!allowed) {
            zones[z] = 'foreign';
            continue;
        }

        const plan = planMove(blocks, selectedId, z);

        zones[z] = !plan ? 'busy' : plan.swap ? 'swap' : 'free';

        if (plan?.swap) swaps[z] = plan.swap;
    }

    const resolved: ResolvedHud | null = resolveHud(blocks, viewer, screen);

    const accept = (view: UiLayoutView) =>
        queryClient.setQueryData(uiLayoutKeys.view(campaignId), view);

    const notify = useNotify();

    const write = useDocumentSave<UiLayout | null, UiLayoutView>({
        send: (layout, expected) =>
            saveUiLayout(campaignId, {
                baseVersion: Number(expected),
                layout,
            }),
        read: () => getUiLayout(campaignId),
        versionOf: (view) => String(view?.version ?? 0),
        holds: (view, sent) => jsonEqual(view.layout, sent),
        accept: (view, sent) => {
            accept(view);
            // edits made while the save was on its way stay, now on top of it
            setEdited((draft) =>
                draft && !jsonEqual(layoutOf(draft), sent)
                    ? { ...draft, base: view.version }
                    : null
            );
        },
        question: () => ({
            title: t('conflict.title'),
            description: t('conflict.message'),
        }),
        theirs: (view) => {
            if (view) accept(view);

            setEdited(null);
            history.clear();
        },
        failed: (e) =>
            void notify(errorMessage(e, t('editor.saveFailed'))),
    });

    const once = useSingleFlight();

    const run = async () => {
        if (!edited || !dirty) return;

        await once(async () => {
            setPending(true);

            try {
                await write(layoutOf(edited), String(edited.base));
            } finally {
                setPending(false);
            }
        });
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
            resolved,
            zones,
            swaps,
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
                apply(
                    preset === 'standard'
                        ? draftOf(null)
                        : { ...current, blocks: HUD_PRESETS[preset] }
                );
            },
            order(ids: string[]) {
                apply({ ...current, actions: orderedActions(ids) });
            },
            undo: () => step(history.undo),
            redo: () => step(history.redo),
            canUndo: history.canUndo,
            canRedo: history.canRedo,
        },
        save: { run, dirty, pending },
    };
}

export type LayoutEditor = ReturnType<typeof useLayoutEditor>;
