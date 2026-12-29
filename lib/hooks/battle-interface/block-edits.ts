import type { portraitRoom } from './portrait-room';
import type { LayoutScreen } from './useLayoutEditor';
import type { NoticeAt } from './useRefusalNotice';

import {
    baseOf,
    copyOf,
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

export interface EditContext<Id extends string> {
    hud: LayoutScreen<Id>['hud'];
    blocks: HudBlocksOf<Id>;
    viewer: HudViewer;
    box: HudSize;
    selectedId: HudKey<Id> | null;
    resolved: ReturnType<LayoutScreen<Id>['hud']['resolveHud']>;
    applyBlocks(next: HudBlocksOf<Id>, merge?: boolean): void;
    say(refusal: HudRefusal<HudKey<Id>> | null, at: NoticeAt): void;
    setSelected(key: HudKey<Id> | null): void;
    setViewer(viewer: HudViewer): void;
}

/** Where a block stands and how big it is */
export function placeEdits<Id extends string>(ctx: EditContext<Id>) {
    const { hud, blocks, viewer, box, selectedId, applyBlocks, say } = ctx;

    type Key = HudKey<Id>;

    const spots = (id: Key) => hud.dropSpots(blocks, id, viewer, box);

    const move = (
        z: HudZone,
        at: NoticeAt = 'block',
        id: Key | null = selectedId
    ) => {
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

    return {
        spots,
        move,
        ask,
        resize,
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
            const size = ctx.resolved?.placed[id]?.cells ?? blocks[id];

            if (!size) return;

            const side =
                direction === 'left' || direction === 'right' ? 'w' : 'h';

            const step = direction === 'right' || direction === 'down' ? 1 : -1;

            resize({ [side]: size[side] + step }, 'block', id);
        },
    };
}

/** Which blocks are on the screen and who sees them */
export function presenceEdits<Id extends string>(ctx: EditContext<Id>) {
    const { hud, blocks, selectedId, applyBlocks, say } = ctx;

    type Key = HudKey<Id>;

    const refusedOff = (id: Key): HudRefusal<Key> => {
        if (!isCopy(id) && hud.registry.blocks[id as Id].required)
            return { reason: 'required', name: id };

        return blocks[id]?.lock
            ? { reason: 'locked', name: id }
            : { reason: 'copyKept' };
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

    return {
        copyBlocked,
        toggle(id: Key, on: boolean, at: NoticeAt = 'block') {
            const next = hud.toggleBlock(blocks, id, on);

            if (!next) {
                say(on ? { reason: 'noRoom', name: id } : refusedOff(id), at);

                return;
            }

            applyBlocks(next);

            // a removed copy is gone, unlike a block switched off
            if (!on && isCopy(id) && id === selectedId) ctx.setSelected(null);
        },
        duplicate(id: Key | null, at: NoticeAt = 'block') {
            const why = copyBlocked(id);

            if (why || !id) return say(why, at);

            const next = hud.duplicateBlock(blocks, id as Id);

            if (!next) return say({ reason: 'noRoom', name: id }, at);

            applyBlocks(next);
            // a new copy is for the DM, so it is edited from their side
            ctx.setViewer('dm');
            ctx.setSelected(copyOf(id as Id));
        },
        /** who sees a block that has a copy, or the copy itself */
        see(id: Key, value: HudViewer | 'all', at: NoticeAt = 'block') {
            const next = hud.seeBlock(blocks, id, value);

            if (!next) return say({ reason: 'seeBlocked', name: id }, at);

            applyBlocks(next);

            // follow the block, so that it does not leave the stage
            if (value !== 'all') ctx.setViewer(value);
        },
    };
}

/** How one block looks in its place */
export function lookEdits<Id extends string>(
    { hud, blocks, applyBlocks }: EditContext<Id>,
    portrait: ReturnType<typeof portraitRoom<Id>>
) {
    type Key = HudKey<Id>;

    return {
        resetBlock(id: Key) {
            applyBlocks(hud.resetBlock(blocks, id));
        },
        space(id: Key, spacing: { m?: HudMargin; p?: number }) {
            applyBlocks(hud.spaceBlock(blocks, id, spacing));
        },
        style(id: Key, style: HudStyle, merge?: boolean) {
            applyBlocks(portrait.styled(id, style), merge);
        },
        lock(id: Key, on: boolean) {
            applyBlocks(hud.lockBlock(blocks, id, on));
        },
    };
}
