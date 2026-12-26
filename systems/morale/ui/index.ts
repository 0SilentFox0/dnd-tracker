import { MoraleBadge } from './battle/MoraleBadge';
import { MoraleLabel } from './battle/MoraleLabel';
import { MoralePanel } from './battle/MoralePanel';
import { MoraleResultOverlayLazy } from './battle/MoraleResultOverlayLazy';
import { moraleFxBadges } from './fx/badges';
import { moraleDiceSource } from './fx/from-morale';
import { MoraleField } from './MoraleField';
import { MoraleRow } from './MoraleRow';
import { MoraleSection } from './MoraleSection';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

export const MORALE_MODULE_UI = defineAddon<SystemUi>(() => ({
    rulesSections: { morale: MoraleSection },
    fx: { dice: [moraleDiceSource], badges: moraleFxBadges },
    forms: { fields: [MoraleField] },
    sheet: { combatRows: [MoraleRow] },
    battle: {
        turnStart: { Panel: MoralePanel, Label: MoraleLabel },
        badges: [MoraleBadge],
        dialogs: [MoraleResultOverlayLazy],
    },
}));
