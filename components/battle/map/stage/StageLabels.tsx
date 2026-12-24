import { HazardTags } from '../hazard-fx/HazardTags';
import { SegmentBars } from '../hazard-fx/SegmentBars';
import type { MapStageLayout } from '../map-stage-types';
import { StageSheet } from './StageSheet';

import { unitOf } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

interface Props {
    map: BattleMapConfig;
    layout: MapStageLayout;
    /** The DM reads what an animated hazard does; null = not shown. */
    tagsRound: number | null;
}

/** Small print of the stage: hazard tags and the strength of wall segments. */
export function StageLabels({ map, layout, tagsRound }: Props) {
    const { pxPerUnit, detail, phone, rotated } = layout;

    const cellPx = unitOf(pxPerUnit * detail);

    return (
        <StageSheet
            detail={detail}
            layer={1}
            className="pointer-events-none"
        >
            {tagsRound !== null && !phone && !rotated && (
                <HazardTags map={map} round={tagsRound} cellPx={cellPx} />
            )}
            <SegmentBars map={map} cellPx={cellPx} />
        </StageSheet>
    );
}
