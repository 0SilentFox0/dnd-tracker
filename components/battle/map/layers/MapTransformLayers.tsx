import type { ReactNode } from 'react';

import { bucketZoom, MapZoomContext } from './map-zoom-context';

import { cn } from '@/lib/utils';

interface Fit {
    width: number;
    height: number;
    rotated: boolean;
}

interface Props {
    cameraMode: boolean;
    fitAll: Fit;
    renderedFit: Fit;
    offset: { x: number; y: number };
    zoom: number;
    detail: number;
    children: ReactNode;
}

export function MapTransformLayers({
    cameraMode,
    fitAll,
    renderedFit,
    offset,
    zoom,
    detail,
    children,
}: Props) {
    return (
        <div
            data-map-content
            className="absolute top-0 left-0 origin-top-left"
            style={{
                width: cameraMode ? fitAll.width : renderedFit.width,
                height: cameraMode ? fitAll.height : renderedFit.height,
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            }}
        >
            <div
                data-map-rotated={renderedFit.rotated || undefined}
                className={cn(
                    'absolute top-0 left-0 origin-top-left',
                    !renderedFit.rotated && 'inset-0'
                )}
                style={
                    renderedFit.rotated
                        ? {
                              width: renderedFit.height,
                              height: renderedFit.width,
                              transform: `translateX(${renderedFit.width}px) rotate(90deg)`,
                          }
                        : undefined
                }
            >
                <MapZoomContext.Provider value={bucketZoom(zoom) / detail}>
                    {children}
                </MapZoomContext.Provider>
            </div>
        </div>
    );
}
