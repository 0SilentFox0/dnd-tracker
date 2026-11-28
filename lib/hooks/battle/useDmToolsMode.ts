'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import type { DmToolsMode } from '@/lib/utils/battle/dm-tools';

const modeStore = createStorageValue<DmToolsMode>('dm-tools-mode', 'simple', {
    parse: (raw) => (raw === 'advanced' ? 'advanced' : 'simple'),
    serialize: (mode) => mode,
});

export function useDmToolsMode() {
    const mode = useStorageValue(modeStore, 'simple');

    return { mode, setMode: modeStore.set };
}
