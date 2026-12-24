import dynamic from 'next/dynamic';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

const PsychologyPanel = dynamic(() =>
    import('@/systems/wfrp/ui/battle/PsychologyPanel').then(
        (m) => m.PsychologyPanel
    )
);

export const PSYCHOLOGY_UI: Addon<SystemUi> = {
    id: 'psychology',
    build: () => ({ battle: { heroPanels: [PsychologyPanel] } }),
};
