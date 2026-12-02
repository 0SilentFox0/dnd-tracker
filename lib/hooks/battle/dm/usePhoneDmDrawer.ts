'use client';

import { createBoolStore } from '@/lib/hooks/battle/scene/bool-store';

const store = createBoolStore();

/** Phone DM drawer state lives in memory only, so it never overwrites the persisted desktop `drawerOpen`. */
export function usePhoneDmDrawer() {
    return { open: store.use(), setOpen: store.set };
}
