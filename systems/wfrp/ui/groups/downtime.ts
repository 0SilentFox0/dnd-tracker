import dynamic from 'next/dynamic';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

const DowntimeTab = dynamic(() =>
    import('@/systems/wfrp/ui/downtime/DowntimeTab').then((m) => m.DowntimeTab)
);

const DowntimePeriodPanel = dynamic(() =>
    import('@/systems/wfrp/ui/downtime/DowntimePeriodPanel').then(
        (m) => m.DowntimePeriodPanel
    )
);

export const DOWNTIME_UI: Addon<SystemUi> = {
    id: 'downtime',
    build: () => ({ DowntimeTab, DowntimePeriodPanel }),
};
