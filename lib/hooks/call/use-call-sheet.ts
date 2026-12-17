'use client';

import { useCallback } from 'react';

import { createExternalStore, useStore } from '@/lib/hooks/common';

const sheet = createExternalStore(false);

export const closeCallSheet = () => sheet.set(false);

export function useCallSheet(): [boolean, (next: boolean) => void] {
    const open = useStore(sheet, (v) => v, false);

    return [open, useCallback((next: boolean) => sheet.set(next), [])];
}
