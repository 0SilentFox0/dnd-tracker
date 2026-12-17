import { createContext, useContext } from 'react';

export const MapZoomContext = createContext(1);

export const useMapZoom = () => useContext(MapZoomContext);

/** Quarter steps keep consumers that only need a coarse zoom from re-rendering on every wheel tick. */
export const bucketZoom = (zoom: number) => Math.round(zoom * 4) / 4;
