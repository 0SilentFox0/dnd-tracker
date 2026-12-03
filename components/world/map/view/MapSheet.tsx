'use client';

import type { HTMLAttributes, ReactNode, RefObject } from 'react';

import { type WorldMapLayout, WorldMapProvider } from './WorldMapContext';

import type { WorldMapGeometry } from '@/lib/hooks/world';

interface MapSheetProps {
    containerRef: RefObject<HTMLDivElement | null>;
    box: WorldMapGeometry['box'];
    gestureProps: HTMLAttributes<HTMLDivElement>;
    layout: WorldMapLayout;
    children: ReactNode;
}

export function MapSheet({
    containerRef,
    box,
    gestureProps,
    layout,
    children,
}: MapSheetProps) {
    return (
        // container is always mounted so useViewport can attach its wheel listener on the first commit
        <div
            ref={containerRef}
            data-testid="world-map-box"
            className="atlas-sheet absolute overflow-hidden"
            style={{
                left: box.left,
                top: box.top,
                width: box.width,
                height: box.height,
                touchAction: 'none',
            }}
            {...gestureProps}
        >
            <WorldMapProvider value={layout}>{children}</WorldMapProvider>
        </div>
    );
}
