import dynamic from 'next/dynamic';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

const DowntimeTab = dynamic(
    () =>
        import('@/systems/wfrpdowntime/ui/DowntimeTab').then((m) => m.DowntimeTab),
    { loading: SlotLoading }
);

const DowntimePeriodPanel = dynamic(
    () =>
        import('@/systems/wfrpdowntime/ui/DowntimePeriodPanel').then(
            (m) => m.DowntimePeriodPanel
        ),
    { loading: () => null }
);

export const WFRPDOWNTIME_MODULE_UI = defineAddon<SystemUi>(() => ({
    DowntimeTab,
    DowntimePeriodPanel,
}));
