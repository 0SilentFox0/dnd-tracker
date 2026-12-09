import { wfrpState } from '../state';
import { hasTalent } from '../traits/talents';
import { hasMomentum } from './momentum';

import type { BattleParticipant } from '@/types/battle';

export const WAR_WIZARD_MAX_CN = 5;

/** War Wizard: with the Action spent, Momentum buys one more cast of a low-CN spell */
export const warWizardWaiver = (
    p: BattleParticipant,
    cn: number | undefined
): boolean =>
    cn !== undefined &&
    cn <= WAR_WIZARD_MAX_CN &&
    p.actionFlags.hasUsedAction &&
    hasMomentum(p) &&
    hasTalent(p, 'warWizard') &&
    !wfrpState(p).noMagicThisTurn;
