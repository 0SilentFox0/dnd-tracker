'use client';

import type { HTMLAttributes, ReactNode, RefObject } from 'react';

import { WorldMapProvider, type buildMapLayout } from './WorldMapContext';

interface MapSheetProps {
    containerRef: RefObject<HTMLDivElement | null>;
    box: { left: number; top: number; width: number; height: number };
    gestureProps: HTMLAttributes<HTMLDivElement>;
    layout: ReturnType<typeof buildMapLayout>;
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
