import { type Dispatch, type SetStateAction, useCallback } from 'react';

import { NO_PLAYABLE_NOTICE } from './mapEditorNotices';

import {
    hasPlayableArea,
    hazardDamage,
    isEdgeTool,
    paintCells,
    type SetupTool,
} from '@/lib/utils/battle/grid';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

/** Hazard brush; empty dice means a hazard without damage */
export interface HazardBrush {
    label: string;
    dice: string;
    damageType: string;
}

interface Params {
    map: BattleMapConfig;
    setMap: Dispatch<SetStateAction<BattleMapConfig>>;
    tool: SetupTool | null;
    brush: HazardBrush;
    setNotice: (notice: LogLine | null) => void;
}

/** Paints the cells of a stroke with the picked tool; a stroke that leaves nowhere to stand is refused. */
export function useCellStroke({ map, setMap, tool, brush, setNotice }: Params) {
    return useCallback(
        (cells: GridPoint[]) => {
            if (!tool || isEdgeTool(tool) || cells.length === 0) return;

            const hazard =
                tool === 'hazard'
                    ? {
                          label: brush.label.trim(),
                          damage: hazardDamage(brush.dice, brush.damageType),
                      }
                    : undefined;

            const next = paintCells(map, cells, tool, hazard);

            if (!hasPlayableArea(next)) return setNotice(NO_PLAYABLE_NOTICE);

            setNotice(null);
            setMap(next);
        },
        [tool, map, brush, setMap, setNotice]
    );
}
