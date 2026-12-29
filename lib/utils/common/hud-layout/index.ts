import { zoneStates } from './draft';
import { planMove, resetBlock, resizeBlock, toggleBlock } from './edit';
import { readBlocks } from './read';
import { overlapsOf } from './rect';
import { resolveHud } from './resolve';
import type {
    HudBlocksOf,
    HudRegistry,
    HudSize,
    HudViewer,
    HudZone,
} from './types';
import { layoutIssues } from './validate';

export type { ZoneState } from './draft';
export { type Rect, sharesScreen, zoneRect } from './rect';
export type { ResolvedHudOf } from './resolve';
export type {
    HudBlocksOf,
    HudBlockSpec,
    HudPlace,
    HudRegistry,
    HudSize,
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
        zoneStates: (blocks: Blocks, id: Id | null) =>
            zoneStates(registry, blocks, id),
        layoutIssues: (blocks: Blocks) => layoutIssues(registry, blocks),
        readBlocks: (raw: Record<string, unknown>) => readBlocks(registry, raw),
    };
}
