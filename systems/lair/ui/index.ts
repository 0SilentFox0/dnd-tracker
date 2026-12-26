import { Castle } from 'lucide-react';

import type { ParticipantTool, SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { hasLair, inLair } from '@/systems/lair/rules/lair';
import { LairResistancesField } from '@/systems/lair/ui/LairResistancesField';

/** Moves the creature into or out of its lair; the lair actions themselves are used from the legendary dialog */
const lairTool: ParticipantTool = {
    id: 'pLair',
    icon: Castle,
    visible: hasLair,
    active: inLair,
    onClick: (p, { onSystemState }) =>
        onSystemState?.(p, { lairActive: !inLair(p) }),
    needs: 'pLegendary',
};

export const LAIR_MODULE_UI = defineAddon<SystemUi>(() => ({
    battle: { participantTools: [lairTool] },
    unitCombatFields: [LairResistancesField],
}));
