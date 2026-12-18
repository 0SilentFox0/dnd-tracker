'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

import { clamp } from '@/lib/utils/common/clamp';
import { createPathDraft } from '@/lib/utils/terrain/paths/draft';
import { pathWidthRange } from '@/lib/utils/terrain/paths/smooth';

export type PathKind = 'river' | 'road';

export type RoadStyle = 'tract' | 'trail';

type Size = { w: number; h: number };

export function useWorldPaths() {
    // Only explicit slider choices are stored; defaults follow the scene size.
    const [overrides, setOverrides] = useState<Partial<Record<PathKind, number>>>({});

    // Pointer tools read the latest widths synchronously, between renders.
    const ref = useRef(overrides);

    const widthOf = useCallback((kind: PathKind, size: Size, worldScale = 1) => {
        const range = pathWidthRange(kind, size, worldScale);

        return clamp(ref.current[kind] ?? range.initial, range.min, range.max);
    }, []);

    const setWidth = useCallback((kind: PathKind, value: number) => {
        ref.current = { ...ref.current, [kind]: value };
        setOverrides(ref.current);
    }, []);

    const [roadStyle, setRoadStyleState] = useState<RoadStyle>('tract');

    const roadStyleRef = useRef(roadStyle);

    const getRoadStyle = useCallback(() => roadStyleRef.current, []);

    const setRoadStyle = useCallback((next: RoadStyle) => {
        roadStyleRef.current = next;
        setRoadStyleState(next);
    }, []);

    const draft = useMemo(() => createPathDraft(), []);

    return { overrides, widthOf, setWidth, draft, roadStyle, setRoadStyle, getRoadStyle };
}
