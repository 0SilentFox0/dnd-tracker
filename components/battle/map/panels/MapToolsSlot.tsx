'use client';

import { createContext, useContext } from 'react';

// undefined = no host (inline); null = host not mounted yet (render nothing)
export const MapPreviewSlotContext = createContext<
    HTMLElement | null | undefined
>(undefined);

export const usePreviewSlot = () => useContext(MapPreviewSlotContext);
