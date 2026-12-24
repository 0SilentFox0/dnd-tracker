import dynamic from 'next/dynamic';

import { AdvancementEditor } from '../AdvancementEditor';
import { AdvancementTab } from '../AdvancementTab';
import { CareersPage } from '../dm/CareersPage';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

// rules sections pull zod via the tables schema; the player profile graph must stay zod-free
const AdvancementSection = dynamic(() =>
    import('@/systems/wfrp/ui/rules/AdvancementSection').then(
        (m) => m.AdvancementSection
    )
);

export const CAREERS_UI: Addon<SystemUi> = {
    id: 'careers',
    build: () => ({
        AdvancementTab,
        AdvancementEditor,
        dmPages: { careers: CareersPage },
        rulesSections: { advancement: AdvancementSection },
    }),
};
