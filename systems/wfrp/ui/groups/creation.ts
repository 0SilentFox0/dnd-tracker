import dynamic from 'next/dynamic';

import { WfrpDraftForm } from '../creation/WfrpDraftForm';

import type { SystemUi } from '@/components/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';

const SpeciesProfileEditor = dynamic(() =>
    import('@/systems/wfrp/ui/creation/SpeciesProfileEditor').then(
        (m) => m.SpeciesProfileEditor
    )
);

export const CREATION_UI: Addon<SystemUi> = {
    id: 'creation',
    build: () => ({
        DraftForm: WfrpDraftForm,
        RaceProfileEditor: SpeciesProfileEditor,
    }),
};
