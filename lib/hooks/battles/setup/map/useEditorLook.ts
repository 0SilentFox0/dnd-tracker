import { type Dispatch, type SetStateAction, useCallback, useMemo } from 'react';

import {
    type MapLookTool,
    useLocalLookController,
    useMapLookTool,
} from '@/lib/hooks/battle/look';
import type { SetupTool } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

interface Params {
    map: BattleMapConfig;
    setMap: Dispatch<SetStateAction<BattleMapConfig>>;
    /** a map mode paints its own look */
    modeActive: boolean;
    setToolState: (tool: SetupTool | null) => void;
    setNotice: (notice: LogLine | null) => void;
}

/** The look tool and the terrain tool share the pointer: picking one puts the other down. */
export function useEditorLook({
    map,
    setMap,
    modeActive,
    setToolState,
    setNotice,
}: Params) {
    const lookController = useLocalLookController({ map, setMap });

    const grid = useMemo(
        () => ({ cols: map.cols, rows: map.rows }),
        [map.cols, map.rows]
    );

    const lookBase = useMapLookTool({
        controller: modeActive ? null : lookController,
        grid,
    });

    const closeLook = lookBase?.setTool;

    const setTool = useCallback(
        (value: SetupTool | null) => {
            if (value) closeLook?.('none');

            setToolState(value);
            setNotice(null);
        },
        [closeLook, setToolState, setNotice]
    );

    const look = useMemo<MapLookTool | null>(
        () =>
            lookBase && {
                ...lookBase,
                setTool: (kind) => {
                    if (kind !== 'none') setToolState(null);

                    lookBase.setTool(kind);
                },
            },
        [lookBase, setToolState]
    );

    return { look, setTool };
}
