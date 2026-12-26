import dynamic from 'next/dynamic';

import { WfrpDraftForm } from './WfrpDraftForm';

import { SlotLoading } from '@/components/common/states/SlotLoading';
import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

const SpeciesProfileEditor = dynamic(
    () =>
        import('@/systems/wfrpcreation/ui/SpeciesProfileEditor').then(
            (m) => m.SpeciesProfileEditor
        ),
    { loading: SlotLoading }
);

export const WFRPCREATION_MODULE_UI = defineAddon<SystemUi>(() => ({
    DraftForm: WfrpDraftForm,
    RaceProfileEditor: SpeciesProfileEditor,
}));
