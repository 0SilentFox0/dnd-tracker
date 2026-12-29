import type { HudRegistry, HudViewer } from '@/lib/utils/common/hud-layout';

export const blocksSeenBy = <Id extends string>(
    { priority, blocks }: HudRegistry<Id>,
    viewer: HudViewer
) =>
    priority.filter((id) => {
        const { audience } = blocks[id];

        return audience === 'all' || audience === viewer;
    });
