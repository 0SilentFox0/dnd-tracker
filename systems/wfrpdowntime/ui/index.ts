import dynamic from 'next/dynamic';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/compose';

const DowntimeTab = dynamic(() =>
    import('@/systems/wfrpdowntime/ui/DowntimeTab').then((m) => m.DowntimeTab)
);

const DowntimePeriodPanel = dynamic(() =>
    import('@/systems/wfrpdowntime/ui/DowntimePeriodPanel').then(
        (m) => m.DowntimePeriodPanel
    )
);

export const WFRPDOWNTIME_MODULE_UI = defineAddon<SystemUi>(() => ({
    DowntimeTab,
    DowntimePeriodPanel,
}));
