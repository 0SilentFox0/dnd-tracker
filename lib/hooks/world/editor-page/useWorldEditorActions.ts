'use client';

import { useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import type { WorldEditorData } from './useWorldEditorData';
import type { WorldEditorTools } from './useWorldEditorTools';

import { MODE_HOME_TOOL } from '@/lib/hooks/world/useMapDrawing';
import { markerAnchor } from '@/lib/utils/world/geometry';
import type { MapPoint } from '@/types/world';

interface Options {
    data: WorldEditorData;
    tools: WorldEditorTools;
    closePanel: () => void;
    focusPoint: (point: MapPoint, zoom?: number) => void;
}

export function useWorldEditorActions({
    data,
    tools,
    closePanel,
    focusPoint,
}: Options) {
    const router = useRouter();

    const pathname = usePathname();

    const { eyes, markers, moveTarget } = data;

    const { reset: resetTarget } = moveTarget;

    const { setRedrawId } = tools;

    const { setTool } = tools.drawing;

    const homeTool = MODE_HOME_TOOL[tools.mode.value];

    const openMap = useCallback(
        (
            id: string | null,
            { keepTool = false }: { keepTool?: boolean } = {}
        ) => {
            closePanel();
            setRedrawId(null);
            resetTarget();

            if (!keepTool) setTool(homeTool);

            router.replace(id ? `${pathname}?map=${id}` : pathname);
        },
        [
            router,
            pathname,
            setTool,
            setRedrawId,
            resetTarget,
            closePanel,
            homeTool,
        ]
    );

    const focusMarker = (id: string) => {
        const marker = markers.find((item) => item.id === id);

        if (marker) focusPoint(markerAnchor(marker));
    };

    const changeEyes = (heroId: string | null) => {
        eyes.setAsHeroId(heroId);
        closePanel();
        setTool(homeTool);
    };

    return { openMap, changeEyes, focusMarker };
}
