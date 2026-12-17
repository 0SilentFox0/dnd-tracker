import { createContext, useContext } from 'react';

export const MapZoomContext = createContext(1);

export const useMapZoom = () => useContext(MapZoomContext);
