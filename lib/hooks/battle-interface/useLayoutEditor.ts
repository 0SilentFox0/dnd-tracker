'use client';

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';

import { lookEdits, placeEdits, presenceEdits } from './block-edits';
import { draftEdits } from './draft-edits';
import { portraitRoom } from './portrait-room';
import { useEditorSelection } from './useEditorSelection';
import { useLayoutDraft } from './useLayoutDraft';
import { useLayoutPersist } from './useLayoutPersist';
import { useLayoutSave } from './useLayoutSave';
import type { NoticeAt } from './useRefusalNotice';

import {
    type createHudLayout,
    type HudBlocksOf,
    type HudKey,
    type HudSize,
    type HudViewer,
} from '@/lib/utils/common/hud-layout';
import type { HudPartsRegistry } from '@/lib/utils/common/hud-layout/parts';
import type { ScreenPart } from '@/lib/utils/common/hud-layout/screen-draft';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    UiLayout,
    UiScreen,
    UiScreenLayout,
} from '@/types/battle/interface';

const DEFAULT_SCREEN: HudSize = { w: 1920, h: 1080 };

export type { NoticeAt };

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
    /** the block the action order belongs to */
    actionsBlock?: Id;
    /** the blocks whose content can be arranged */
    parts?: HudPartsRegistry;
    /** the content px a block with portraits takes to draw them that much larger */
    portraitNeed?(
        id: Id,
        at: { px: HudSize; wanted: number; timerUnder: boolean }
    ): Partial<HudSize>;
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

    const { picked, setSelected, select, notice, say, clear } =
        useEditorSelection<Key>();

    /** a block is on its way under the pointer */
    const [dragging, setDragging] = useState(false);

    /** null until the stage has measured its previews */
    const [openShare, setOpenShare] = useState<number | null>(null);

    const { current, unsaved } = draft;

    const blocks = current.blocks ?? hud.defaults;

    // a copy that was undone away or a block the viewer does not see is not selected
    const selectedId =
        picked && hud.seenBy(blocks, viewer).includes(picked) ? picked : null;

    /** what the blocks are laid over */
    const box = { w: screen.w - def.frame.w, h: screen.h - def.frame.h };

    const { persist, savedAt } = useLayoutPersist(draft, save);

    // a change that changes nothing must not switch the grid on
    const applyBlocks = (next: HudBlocksOf<Id>, merge?: boolean) => {
        if (jsonEqual(next, blocks)) return;

        clear();
        draft.apply({ ...current, blocks: next }, merge);
    };

    const resolved = hud.resolveHud(blocks, viewer, box);

    const portrait = portraitRoom(def, blocks, viewer, box);

    const context = {
        hud,
        blocks,
        viewer,
        box,
        selectedId,
        resolved,
        applyBlocks,
        say,
        setSelected,
        setViewer,
    };

    const { spots, move, ask, resize, nudge, grow } = placeEdits(context);

    const { toggle, duplicate, see, copyBlocked } = presenceEdits(context);


    return {
        def,
        draft: {
            blocks,
            actions: current.actions,
            parts: current.parts,
            standard: !current.blocks,
            clean: draft.clean,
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
            portraitShort: portrait.short,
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
            see,
            nudge,
            grow,
            ...lookEdits(context, portrait),
            ...draftEdits(def, draft, clear),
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
