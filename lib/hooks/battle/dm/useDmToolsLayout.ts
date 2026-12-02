'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import type { DmBlockId } from '@/lib/utils/battle/dm-tools';

export type DmLayoutBlockId = Exclude<DmBlockId, 'map'>;

export interface DmToolsLayout {
    drawerOpen: boolean;
    paletteOpen: boolean;
    blocks: Record<DmLayoutBlockId, boolean>;
}

const DEFAULTS: DmToolsLayout = {
    drawerOpen: true,
    paletteOpen: true,
    blocks: { battle: true, party: true, atmosphere: false, sound: false },
};

const flag = (value: unknown, fallback: boolean) =>
    typeof value === 'boolean' ? value : fallback;

function parse(raw: string | null): DmToolsLayout {
    if (!raw) return DEFAULTS;

    try {
        const data = JSON.parse(raw) as Partial<DmToolsLayout> | null;

        const blocks: Partial<Record<DmLayoutBlockId, unknown>> =
            data?.blocks ?? {};

        return {
            drawerOpen: flag(data?.drawerOpen, DEFAULTS.drawerOpen),
            paletteOpen: flag(data?.paletteOpen, DEFAULTS.paletteOpen),
            blocks: {
                battle: flag(blocks.battle, DEFAULTS.blocks.battle),
                party: flag(blocks.party, DEFAULTS.blocks.party),
                atmosphere: flag(blocks.atmosphere, DEFAULTS.blocks.atmosphere),
                sound: flag(blocks.sound, DEFAULTS.blocks.sound),
            },
        };
    } catch {
        return DEFAULTS;
    }
}

const layoutStore = createStorageValue('dm-tools-layout', DEFAULTS, {
    parse,
    serialize: JSON.stringify,
});

export function useDmToolsLayout() {
    const layout = useStorageValue(layoutStore, DEFAULTS);

    return {
        ...layout,
        setDrawerOpen: (drawerOpen: boolean) =>
            layoutStore.set({ ...layoutStore.get(), drawerOpen }),
        setPaletteOpen: (paletteOpen: boolean) =>
            layoutStore.set({ ...layoutStore.get(), paletteOpen }),
        toggleBlock: (id: DmLayoutBlockId) => {
            const current = layoutStore.get();

            layoutStore.set({
                ...current,
                blocks: { ...current.blocks, [id]: !current.blocks[id] },
            });
        },
    };
}
