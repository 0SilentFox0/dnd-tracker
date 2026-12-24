import dynamic from 'next/dynamic';
import { Crown } from 'lucide-react';

import type { ParticipantTool } from '@/components/systems/types';
import { hasLegendaryActions } from '@/systems/d20/rules/legendary/options';

const LegendaryActionDialog = dynamic(() =>
    import('./LegendaryActionDialog').then((m) => m.LegendaryActionDialog)
);

/** Opens the legendary actions; the scene actions of a module (a lair) are used from the same dialog */
export const legendaryTool: ParticipantTool = {
    id: 'pLegendary',
    icon: Crown,
    visible: hasLegendaryActions,
    Dialog: LegendaryActionDialog,
};
