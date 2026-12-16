'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import type { DmBlockId } from '@/lib/utils/battle/dm-tools';

export type DmLayoutBlockId = Exclude<DmBlockId, 'map'>;

export type DmTab =
    | Exclude<DmLayoutBlockId, 'sound'>
    | 'music'
    | 'soundboard'
    | 'log';

export const DM_TABS: readonly DmTab[] = [
    'battle',
    'party',
    'atmosphere',
    'music',
    'soundboard',
    'log',
];

// the single `sound` tab was split into music + soundboard
const migrate = (value: unknown) => (value === 'sound' ? 'music' : value);

export interface DmToolsLayout {
    activeTab: DmTab;
    backTab: DmTab;
}

const DEFAULTS: DmToolsLayout = { activeTab: 'battle', backTab: 'battle' };

const isTab = (value: unknown): value is DmTab =>
    DM_TABS.includes(value as DmTab);

// pre-tabs state stored one open flag per block; the first open block becomes the tab
function legacyTab(blocks: unknown): DmTab | undefined {
    if (typeof blocks !== 'object' || blocks === null) return undefined;

    const flags = blocks as Partial<Record<DmLayoutBlockId, unknown>>;

    const open = (id: string) =>
        flags[(id === 'music' ? 'sound' : id) as DmLayoutBlockId] === true;

    return DM_TABS.find((id) => id !== 'log' && id !== 'soundboard' && open(id));
}

function parse(raw: string | null): DmToolsLayout {
    if (!raw) return DEFAULTS;

    try {
        const data = JSON.parse(raw) as {
            activeTab?: unknown;
            backTab?: unknown;
            blocks?: unknown;
        } | null;

        const stored = migrate(data?.activeTab);

        const storedBack = migrate(data?.backTab);

        const activeTab = isTab(stored)
            ? stored
            : (legacyTab(data?.blocks) ?? DEFAULTS.activeTab);

        return {
            activeTab,
            backTab:
                isTab(storedBack) && storedBack !== 'log'
                    ? storedBack
                    : activeTab === 'log'
                      ? DEFAULTS.backTab
                      : activeTab,
        };
    } catch {
        return DEFAULTS;
    }
}

const layoutStore = createStorageValue('dm-tools-layout', DEFAULTS, {
    parse,
    serialize: JSON.stringify,
});

function setActiveTab(activeTab: DmTab) {
    const { activeTab: current, backTab } = layoutStore.get();

    layoutStore.set({
        activeTab,
        backTab: activeTab === 'log' && current !== 'log' ? current : backTab,
    });
}

export function useDmToolsLayout() {
    const layout = useStorageValue(layoutStore, DEFAULTS);

    return { ...layout, setActiveTab };
}
