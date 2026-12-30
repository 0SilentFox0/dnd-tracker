import { audienceOf, withCopies } from './copies';
import { zoneStates } from './draft';
import { dropSpots } from './drop';
import {
    duplicateBlock,
    lockBlock,
    planMove,
    resetBlock,
    resizeBlock,
    seeBlock,
    spaceBlock,
    styleBlock,
    toggleBlock,
} from './edit';
import { readBlocks } from './read';
import { overlapsOf } from './rect';
import { askSize, moveRefusal } from './refusal';
import { resolveHud } from './resolve';
import type {
    HudBlocksOf,
    HudKey,
    HudMargin,
    HudRegistry,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from './types';
import { layoutIssues } from './validate';

export {
    audienceOf,
    baseOf,
    copyOf,
    isCopy,
    keyName,
    withCopies,
} from './copies';
export type { ZoneState } from './draft';
export { type HudDirection, type HudDropSpot, spotAt, spotTowards } from './drop';
export { duplicateBlock } from './edit';
export { type Rect, sharesScreen, zoneRect } from './rect';
export { blamedBy, type HudRefusal } from './refusal';
export type { HudPlacedBlock, ResolvedHudOf } from './resolve';
export {
    fitSpacing,
    HUD_MARGIN_MAX,
    HUD_PADDING_MAX,
    marginSides,
} from './spacing';
export {
    cleanPlace,
    HUD_AVATARS,
    HUD_BG,
    HUD_FONTS,
    HUD_FRAMES,
    HUD_SCALES,
    HUD_TEXTS,
    styleIssue,
} from './style';
export type {
    HudBlocksOf,
    HudBlockSpec,
    HudKey,
    HudMargin,
    HudPlace,
    HudRegistry,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from './types';
export type { LayoutIssue } from './validate';
export { HUD_COLS, HUD_PADDING_PX, HUD_ROWS, HUD_ZONES } from './zones';

/** The geometry bound to one screen's block registry; copies present in `blocks` join it */
export function createHudLayout<Id extends string>(registry: HudRegistry<Id>) {
    type Key = HudKey<Id>;

    type Blocks = HudBlocksOf<Id>;

    const defaults = Object.fromEntries(
        registry.priority.map((id) => {
            const spec = registry.blocks[id];

            return [id, spec.defaultOff ? null : spec.default];
        })
    ) as Blocks;

    // the extended registry with the blocks typed by its keys
    const of = (blocks: Blocks) =>
        [
            withCopies(registry, blocks),
            blocks as HudBlocksOf<Key>,
        ] as const;

    return {
        registry,
        defaults,
        overlapsOf: (blocks: Blocks) => overlapsOf(...of(blocks)),
        resolveHud: (blocks: Blocks, viewer: HudViewer, box: HudSize) =>
            resolveHud(...of(blocks), viewer, box),
        planMove: (blocks: Blocks, id: Key, z: HudZone) =>
            planMove(...of(blocks), id, z),
        resizeBlock: (blocks: Blocks, id: Key, size: HudSize) =>
            resizeBlock(...of(blocks), id, size),
        toggleBlock: (blocks: Blocks, id: Key, on: boolean) =>
            toggleBlock(...of(blocks), id, on),
        duplicateBlock: (blocks: Blocks, id: Id) =>
            duplicateBlock(registry, blocks, id),
        resetBlock: (blocks: Blocks, id: Key) =>
            resetBlock(...of(blocks), id),
        spaceBlock: (
            blocks: Blocks,
            id: Key,
            spacing: { m?: HudMargin; p?: number }
        ) => spaceBlock(...of(blocks), id, spacing),
        styleBlock: (blocks: Blocks, id: Key, style: HudStyle) =>
            styleBlock(...of(blocks), id, style),
        lockBlock: (blocks: Blocks, id: Key, on: boolean) =>
            lockBlock(...of(blocks), id, on),
        seeBlock: (blocks: Blocks, id: Key, see: HudViewer | 'all') =>
            seeBlock(...of(blocks), id, see),
        audienceOf: (blocks: Blocks, id: Key) =>
            audienceOf(registry, blocks, id),
        /** what the viewer has to edit, a copy after its original */
        seenBy: (blocks: Blocks, viewer: HudViewer): Key[] =>
            registry.priority.flatMap((id) => {
                const copy: Key = `${id}~2`;

                const keys: Key[] = blocks[copy] ? [id, copy] : [id];

                return keys.filter((key) => {
                    const audience = audienceOf(registry, blocks, key);

                    return audience === 'all' || audience === viewer;
                });
            }),
        moveRefusal: (blocks: Blocks, id: Key, z: HudZone) =>
            moveRefusal(...of(blocks), id, z),
        askSize: (
            blocks: Blocks,
            id: Key,
            asked: Partial<HudSize>,
            viewer: HudViewer,
            box: HudSize
        ) => askSize(...of(blocks), id, asked, viewer, box),
        dropSpots: (
            blocks: Blocks,
            id: Key,
            viewer: HudViewer,
            box: HudSize
        ) => dropSpots(...of(blocks), id, viewer, box),
        zoneStates: (blocks: Blocks, id: Key | null) =>
            zoneStates(...of(blocks), id),
        layoutIssues: (blocks: Blocks) => layoutIssues(...of(blocks)),
        readBlocks: (raw: Record<string, unknown>) => readBlocks(registry, raw),
    };
}
