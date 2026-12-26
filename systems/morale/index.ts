import {
    legacyCapShape,
    moraleColumnShape,
    moralePart,
    moraleResetState,
    redactMoraleSlot,
} from './rules/cap';
import { moraleSheetBlock } from './rules/sheet-block';
import { resetPendingMorale } from './rules/state';
import { applyPendingMorale } from './rules/turn/apply-pending';
import { moraleGate } from './rules/turn/gate';
import { moraleOutcomeOf } from './rules/turn/outcome';

import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { awaitsMoraleCheck } from '@/systems/morale/rules/check/awaits-check';
import { effectiveMorale } from '@/systems/morale/rules/effective-morale';

export const MORALE_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    combat: {
        turn: {
            beforeAdvance: [applyPendingMorale],
            resetState: [moraleResetState],
            resetScene: [resetPendingMorale],
            actGates: [moraleGate],
            startCheck: {
                due: awaitsMoraleCheck,
                valueOf: (p, all) => effectiveMorale(p, all).value,
                outcomeOf: moraleOutcomeOf,
            },
        },
    },
    sheet: { blocks: [moraleSheetBlock] },
    participant: {
        fromCharacter: [moralePart],
        fromUnit: [moralePart],
        legacyShapes: [legacyCapShape, moraleColumnShape],
        redactSlot: [redactMoraleSlot],
    },
}));
