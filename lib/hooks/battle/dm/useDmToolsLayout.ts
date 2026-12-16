'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import type { DmBlockId } from '@/lib/utils/battle/dm-tools';

export type DmLayoutBlockId = Exclude<DmBlockId, 'map'>;

export type DmTab =
    | Exclude<DmLayoutBlockId, 'sound'>
    | 'music'
    | 'soundboard';

export const DM_TABS: readonly DmTab[] = [
    'battle',
    'party',
    'atmosphere',
    'music',
    'soundboard',
];

// `sound` was split into music + soundboard; the log tab moved to the top-right log button
const migrate = (value: unknown) =>
    value === 'sound' ? 'music' : value === 'log' ? 'battle' : value;

export interface DmToolsLayout {
    activeTab: DmTab;
}

const DEFAULTS: DmToolsLayout = { activeTab: 'battle' };

const isTab = (value: unknown): value is DmTab =>
    DM_TABS.includes(value as DmTab);

// pre-tabs state stored one open flag per block; the first open block becomes the tab
function legacyTab(blocks: unknown): DmTab | undefined {
    if (typeof blocks !== 'object' || blocks === null) return undefined;

    const flags = blocks as Partial<Record<DmLayoutBlockId, unknown>>;

    const open = (id: string) =>
        flags[(id === 'music' ? 'sound' : id) as DmLayoutBlockId] === true;

    return DM_TABS.find((id) => id !== 'soundboard' && open(id));
}

function parse(raw: string | null): DmToolsLayout {
    if (!raw) return DEFAULTS;

    try {
        const data = JSON.parse(raw) as {
            activeTab?: unknown;
            blocks?: unknown;
        } | null;

        const stored = migrate(data?.activeTab);

        const activeTab = isTab(stored)
            ? stored
            : (legacyTab(data?.blocks) ?? DEFAULTS.activeTab);

        return { activeTab };
    } catch {
        return DEFAULTS;
    }
}

const layoutStore = createStorageValue('dm-tools-layout', DEFAULTS, {
    parse,
    serialize: JSON.stringify,
});

function setActiveTab(activeTab: DmTab) {
    layoutStore.set({ activeTab });
}

export function useDmToolsLayout() {
    const layout = useStorageValue(layoutStore, DEFAULTS);

    return { ...layout, setActiveTab };
}
