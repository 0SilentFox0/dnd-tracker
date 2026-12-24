import { createContext, useContext } from 'react';

/** Screen pixels per pixel of a `StageSheet`; times `layout.detail` = per pixel of the stage. */
export const MapZoomContext = createContext(1);

export const useMapZoom = () => useContext(MapZoomContext);

/** Quarter steps keep consumers that only need a coarse zoom from re-rendering on every wheel tick. */
export const bucketZoom = (zoom: number) => Math.max(1, Math.round(zoom * 4)) / 4;
