'use client';

import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

import { useLayoutDraft } from './useLayoutDraft';
import { useLayoutSave } from './useLayoutSave';

import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';
import {
    baseOf,
    copyOf,
    type createHudLayout,
    type HudBlocksOf,
    type HudDirection,
    type HudKey,
    type HudMargin,
    type HudRefusal,
    type HudSize,
    type HudStyle,
    type HudViewer,
    type HudZone,
    isCopy,
    spotTowards,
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

const NOTICE_MS = 4000;

/** Where a refusal is shown: at the pointer, by the selected block, or under a size field */
export type NoticeAt = { x: number; y: number } | 'block' | 'w' | 'h';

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

    type Key = HudKey<Id>;

    const [selectedId, setSelected] = useState<Key | null>(null);

    const [notice, setNotice] = useState<{
        refusal: HudRefusal<Key>;
        at: NoticeAt;
    } | null>(null);

    useEffect(() => {
        if (!notice) return;

        const timer = setTimeout(() => setNotice(null), NOTICE_MS);

        return () => clearTimeout(timer);
    }, [notice]);

    const select = (key: Key | null) => {
        if (key !== selectedId) setNotice(null);

        setSelected(key);
    };

    const say = (refusal: HudRefusal<Key> | null, at: NoticeAt) =>
        setNotice(refusal && { refusal, at });

    /** a block is on its way under the pointer */
    const [dragging, setDragging] = useState(false);

    /** null until the stage has measured its previews */
    const [openShare, setOpenShare] = useState<number | null>(null);

    const { current, unsaved } = draft;

    const blocks = current.blocks ?? hud.defaults;

    /** what the blocks are laid over */
    const box = { w: screen.w - def.frame.w, h: screen.h - def.frame.h };

    /** when this visit last saved */
    const [savedAt, setSavedAt] = useState<number | null>(null);

    const persist = async () => {
        if (!unsaved) return true;

        const saved = await save.run(unsaved.layout, unsaved.base);

        if (saved) setSavedAt(Date.now());

        return saved;
    };

    useUnsavedChangesGuard(
        !!unsaved,
        undefined,
        undefined,
        false,
        persist
    );

    // a change that changes nothing must not switch the grid on
    const applyBlocks = (next: HudBlocksOf<Id>) => {
        if (jsonEqual(next, blocks)) return;

        setNotice(null);
        draft.apply({ ...current, blocks: next });
    };

    const resolved = hud.resolveHud(blocks, viewer, box);

    const spots = (id: Key) => hud.dropSpots(blocks, id, viewer, box);

    const move = (
        z: HudZone,
        at: NoticeAt = 'block',
        id: Key | null = selectedId) => {
        if (!id) return;

        const plan = hud.planMove(blocks, id, z);

        if (plan) applyBlocks(plan.blocks);
        else say(hud.moveRefusal(blocks, id, z), at);
    };

    const ask = (asked: Partial<HudSize>, id: Key) =>
        hud.askSize(blocks, id, asked, viewer, box);

    const resize = (
        asked: Partial<HudSize>,
        at: NoticeAt = 'block',
        id: Key | null = selectedId
    ) => {
        if (!id) return;

        const { blocks: next, refusal } = ask(asked, id);

        applyBlocks(next);
        say(refusal, at);
    };

    const refusedOff = (id: Key): HudRefusal<Key> => {
        if (!isCopy(id) && hud.registry.blocks[id as Id].required)
            return { reason: 'required', name: id };

        return blocks[id]?.lock
            ? { reason: 'locked', name: id }
            : { reason: 'copyKept' };
    };

    const toggle = (id: Key, on: boolean, at: NoticeAt = 'block') => {
        const next = hud.toggleBlock(blocks, id, on);

        if (!next) {
            say(on ? { reason: 'noRoom', name: id } : refusedOff(id), at);

            return;
        }

        applyBlocks(next);

        // a removed copy is gone, unlike a block switched off
        if (!on && isCopy(id) && id === selectedId) setSelected(null);
    };

    /** why the block cannot be duplicated, short of room; null = it can be tried */
    const copyBlocked = (id: Key | null): HudRefusal<Key> | null => {
        if (!id) return { reason: 'noSelection' };

        const base = baseOf<Id>(id);

        if (!hud.registry.blocks[base].copy)
            return { reason: 'noCopy', name: id };

        if (isCopy(id) || blocks[copyOf(base)])
            return { reason: 'hasCopy', name: base };

        return blocks[id] ? null : { reason: 'off', name: id };
    };

    const duplicate = (id: Key | null, at: NoticeAt = 'block') => {
        const why = copyBlocked(id);

        if (why || !id) return say(why, at);

        const next = hud.duplicateBlock(blocks, id as Id);

        if (!next) return say({ reason: 'noRoom', name: id }, at);

        applyBlocks(next);
        // a new copy is for the DM, so it is edited from their side
        setViewer('dm');
        setSelected(copyOf(id as Id));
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
            resolved,
            ...hud.zoneStates(blocks, selectedId),
        },
        selected: { id: selectedId, select },
        /** the last refused edit; null after a few seconds or the next change */
        notice,
        say,
        spots,
        dragging,
        setDragging,
        copyBlocked,
        /** what a resize to `asked` cells would be refused with */
        check(asked: Partial<HudSize>, at: NoticeAt) {
            if (selectedId) say(ask(asked, selectedId).refusal, at);
        },
        edit: {
            move,
            resize,
            toggle,
            duplicate,
            /** who sees a block that has a copy, or the copy itself */
            see(id: Key, value: HudViewer | 'all', at: NoticeAt = 'block') {
                const next = hud.seeBlock(blocks, id, value);

                if (!next) return say({ reason: 'seeBlocked', name: id }, at);

                applyBlocks(next);

                // follow the block, so that it does not leave the stage
                if (value !== 'all') setViewer(value);
            },
            /** to the next zone that way */
            nudge(direction: HudDirection, id: Key) {
                if (blocks[id]?.lock)
                    return say({ reason: 'locked', name: id }, 'block');

                const spot = spotTowards(spots(id), direction);

                if (!spot) return say({ reason: 'noZone' }, 'block');

                if (spot.refusal) say(spot.refusal, 'block');
                else move(spot.zone, 'block', id);
            },
            /** one cell: right and down make it bigger */
            grow(direction: HudDirection, id: Key) {
                const size = resolved?.placed[id]?.cells ?? blocks[id];

                if (!size) return;

                const side =
                    direction === 'left' || direction === 'right' ? 'w' : 'h';

                const step =
                    direction === 'right' || direction === 'down' ? 1 : -1;

                resize({ [side]: size[side] + step }, 'block', id);
            },
            resetBlock(id: Key) {
                applyBlocks(hud.resetBlock(blocks, id));
            },
            space(id: Key, spacing: { m?: HudMargin; p?: number }) {
                applyBlocks(hud.spaceBlock(blocks, id, spacing));
            },
            style(id: Key, style: HudStyle) {
                applyBlocks(hud.styleBlock(blocks, id, style));
            },
            lock(id: Key, on: boolean) {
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
            run: persist,
            dirty: !!unsaved,
            pending: save.pending,
            savedAt,
        },
    };
}

export type LayoutEditorOf<Id extends string> = ReturnType<
    typeof useLayoutEditor<Id>
>;
