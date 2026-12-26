import { useMemo } from 'react';

import { useMapMotionTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMotionTool';
import type { MapMotion } from '@/types/battle/grid';

/** The battle's motion tool over the draft map: its mutation writes the draft at once. */
export function useEditorMotion(
    current: MapMotion | null,
    setMotion: (motion: MapMotion | null) => void
) {
    const mutation = useMemo(
        () => ({
            mutate: ({ motion }: { motion: MapMotion | null }) =>
                setMotion(motion),
            isPending: false,
        }),
        [setMotion]
    );

    return useMapMotionTool({ isDM: true, current, mutation });
}
