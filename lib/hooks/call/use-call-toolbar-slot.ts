'use client';

import { useCallback } from 'react';

import { createExternalStore, useStore } from '@/lib/hooks/common';

const toolbarSlot = createExternalStore<HTMLElement | null>(null);

/** Ref callback for the toolbar element that hosts the battle call button. */
export function useBindCallToolbarSlot(): (el: HTMLElement | null) => void {
    return useCallback((el) => toolbarSlot.set(el), []);
}

export function useCallToolbarTarget(): HTMLElement | null {
    return useStore(toolbarSlot, (el) => el, null);
}
