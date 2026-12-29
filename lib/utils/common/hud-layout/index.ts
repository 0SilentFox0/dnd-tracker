import { zoneStates } from './draft';
import {
    lockBlock,
    planMove,
    resetBlock,
    resizeBlock,
    spaceBlock,
    styleBlock,
    toggleBlock,
} from './edit';
import { readBlocks } from './read';
import { overlapsOf } from './rect';
import { resolveHud } from './resolve';
import type {
    HudBlocksOf,
    HudMargin,
    HudRegistry,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from './types';
import { layoutIssues } from './validate';

export type { ZoneState } from './draft';
export { type Rect, sharesScreen, zoneRect } from './rect';
export type { HudPlacedBlock, ResolvedHudOf } from './resolve';
export {
    fitSpacing,
    HUD_MARGIN_MAX,
    HUD_PADDING_MAX,
    marginSides,
} from './spacing';
export {
    cleanPlace,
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

/** The geometry bound to one screen's block registry */
export function createHudLayout<Id extends string>(registry: HudRegistry<Id>) {
    type Blocks = HudBlocksOf<Id>;

    const defaults = Object.fromEntries(
        registry.priority.map((id) => {
            const spec = registry.blocks[id];

            return [id, spec.defaultOff ? null : spec.default];
        })
    ) as Blocks;

    return {
        registry,
        defaults,
        overlapsOf: (blocks: Blocks) => overlapsOf(registry, blocks),
        resolveHud: (blocks: Blocks, viewer: HudViewer, box: HudSize) =>
            resolveHud(registry, blocks, viewer, box),
        planMove: (blocks: Blocks, id: Id, z: HudZone) =>
            planMove(registry, blocks, id, z),
        resizeBlock: (blocks: Blocks, id: Id, size: HudSize) =>
            resizeBlock(registry, blocks, id, size),
        toggleBlock: (blocks: Blocks, id: Id, on: boolean) =>
            toggleBlock(registry, blocks, id, on),
        resetBlock: (blocks: Blocks, id: Id) =>
            resetBlock(registry, blocks, id),
        spaceBlock: (
            blocks: Blocks,
            id: Id,
            spacing: { m?: HudMargin; p?: number }
        ) => spaceBlock(registry, blocks, id, spacing),
        styleBlock: (blocks: Blocks, id: Id, style: HudStyle) =>
            styleBlock(registry, blocks, id, style),
        lockBlock: (blocks: Blocks, id: Id, on: boolean) =>
            lockBlock(registry, blocks, id, on),
        zoneStates: (blocks: Blocks, id: Id | null) =>
            zoneStates(registry, blocks, id),
        layoutIssues: (blocks: Blocks) => layoutIssues(registry, blocks),
        readBlocks: (raw: Record<string, unknown>) => readBlocks(registry, raw),
    };
}
