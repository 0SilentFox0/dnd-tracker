import type { PaintCtx } from '@/lib/utils/canvas/terrain/settlement/style';
import { treeBrush } from '@/lib/utils/canvas/terrain/settlement/trees/brush';
import { COLOR_TREES } from '@/lib/utils/canvas/terrain/settlement/trees/color';
import { INK_TREES } from '@/lib/utils/canvas/terrain/settlement/trees/ink';
import type { STree } from '@/types/maps/terrain';

export function drawTree(p: PaintCtx, t: STree): void {
    const trees = p.st === 'c' ? COLOR_TREES : INK_TREES;

    if (p.st === 'p') p.c.lineJoin = 'round';

    (trees[t.sp] ?? trees.oak)(treeBrush(p, t));
}
