'use client';

import { useDmToolsLayout } from '@/lib/hooks/battle/dm/useDmToolsLayout';
import { useHudBlock } from '@/lib/hooks/battle/scene/useHudVisibility';

/** The DM reads the battle log in a tab of the tools panel instead of a separate drawer. */
export function useDmLogTab() {
    const { activeTab, backTab, setActiveTab } = useDmToolsLayout();

    const { collapsed, toggle } = useHudBlock('dm');

    const open = activeTab === 'log' && !collapsed;

    const toggleLog = () => {
        if (open) {
            setActiveTab(backTab);

            return;
        }

        setActiveTab('log');

        if (collapsed) toggle();
    };

    return { open, toggleLog };
}
