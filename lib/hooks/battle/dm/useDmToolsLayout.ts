'use client';

import { createStorageValue, useStorageValue } from '@/lib/hooks/common';
import type { DmBlockId } from '@/lib/utils/battle/dm-tools';

export type DmLayoutBlockId = Exclude<DmBlockId, 'map'>;

export type DmTab = DmLayoutBlockId | 'log';

export const DM_TABS: readonly DmTab[] = [
    'battle',
    'party',
    'atmosphere',
    'sound',
    'log',
];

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

    return DM_TABS.find((id) => id !== 'log' && flags[id as DmLayoutBlockId] === true);
}

function parse(raw: string | null): DmToolsLayout {
    if (!raw) return DEFAULTS;

    try {
        const data = JSON.parse(raw) as {
            activeTab?: unknown;
            backTab?: unknown;
            blocks?: unknown;
        } | null;

        const activeTab = isTab(data?.activeTab)
            ? data.activeTab
            : (legacyTab(data?.blocks) ?? DEFAULTS.activeTab);

        return {
            activeTab,
            backTab:
                isTab(data?.backTab) && data.backTab !== 'log'
                    ? data.backTab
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
