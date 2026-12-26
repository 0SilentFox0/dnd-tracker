import dynamic from 'next/dynamic';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

const PsychologyPanel = dynamic(
    () =>
        import('@/systems/wfrppsychology/ui/PsychologyPanel').then(
            (m) => m.PsychologyPanel
        ),
    { loading: () => null }
);

export const WFRPPSYCHOLOGY_MODULE_UI = defineAddon<SystemUi>(() => ({
    battle: { heroPanels: [PsychologyPanel] },
}));
