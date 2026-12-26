import { ChoicesBodySchema } from '../../rules/choices/schema';
import { arcaneRecoveryOperation } from './arcane-recovery';
import { choicesOperation } from './choices';
import { LevelUpBodySchema } from './class-level-up';
import { hitDiceOperation } from './hit-dice';
import { levelUpOperation } from './level-up';

import { asSystemOperation, withCharacterId } from '@/lib/server/systems/kit';
import type { SystemOperation } from '@/lib/server/systems/types';
import {
    arcaneRecoverySchema,
    hitDieSchema,
} from '@/systems/d20/server/operations/schemas';

export const D20_OPERATIONS: Record<string, SystemOperation> = {
    'level-up': {
        operation: asSystemOperation(levelUpOperation),
        input: withCharacterId(LevelUpBodySchema),
    },
    'hit-dice': {
        operation: asSystemOperation(hitDiceOperation),
        input: withCharacterId(hitDieSchema),
    },
    'arcane-recovery': {
        operation: asSystemOperation(arcaneRecoveryOperation),
        input: withCharacterId(arcaneRecoverySchema),
    },
    choices: {
        operation: asSystemOperation(choicesOperation),
        input: withCharacterId(ChoicesBodySchema),
        confirm: 'always',
    },
};
