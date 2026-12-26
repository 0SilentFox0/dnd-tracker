import dynamic from 'next/dynamic';

import { CareersPage } from './dm/CareersPage';
import { AdvancementEditor } from './AdvancementEditor';
import { AdvancementTab } from './AdvancementTab';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

// rules sections pull zod via the advancement schema; the player profile graph must stay zod-free
const AdvancementSection = dynamic(
    () =>
        import('@/systems/wfrpcareers/ui/rules/AdvancementSection').then(
            (m) => m.AdvancementSection
        ),
    { loading: SlotLoading }
);

export const WFRPCAREERS_MODULE_UI = defineAddon<SystemUi>(() => ({
    AdvancementTab,
    AdvancementEditor,
    dmPages: { careers: CareersPage },
    rulesSections: { advancement: AdvancementSection },
}));
