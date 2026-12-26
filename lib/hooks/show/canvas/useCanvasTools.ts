'use client';

import { useCallback, useMemo, useState } from 'react';

import type { Target } from './layer-gestures';

import type { CanvasToolId } from '@/lib/utils/show/layers/tools';
import type { InkColor, InkWidth } from '@/types/media/show-layers';

export interface CanvasTools {
    tool: CanvasToolId;
    setTool(t: CanvasToolId): void;
    style: { color: InkColor; width: InkWidth };
    setStyle(s: Partial<{ color: InkColor; width: InkWidth }>): void;
    selection: Target | null;
    select(s: Target | null): void;
}

export function useCanvasTools(slideId: string | null): CanvasTools {
    const [tool, setTool] = useState<CanvasToolId>('select');

    const [style, setStyleState] = useState<CanvasTools['style']>({
        color: 'gold',
        width: 'm',
    });

    const [picked, setPicked] = useState<{
        slideId: string | null;
        value: Target | null;
    }>({ slideId, value: null });

    const select = useCallback(
        (value: Target | null) => setPicked({ slideId, value }),
        [slideId]
    );

    const setStyle = useCallback(
        (s: Partial<CanvasTools['style']>) =>
            setStyleState((prev) => ({ ...prev, ...s })),
        []
    );

    const selection = picked.slideId === slideId ? picked.value : null;

    return useMemo(
        () => ({ tool, setTool, style, setStyle, selection, select }),
        [tool, style, setStyle, selection, select]
    );
}
