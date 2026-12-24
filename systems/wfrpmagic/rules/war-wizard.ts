import { hasMomentum } from '../combat/momentum';
import { wfrpState } from '../state';
import { hasTalent } from '../traits/talents';

import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import type { ActionAssertCtx } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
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

export function assertCast(
    ctx: ActionAssertCtx
): { waivesAction: true } | void {
    if (ctx.kind !== 'cast') return;

    if (wfrpState(ctx.actor).noMagicThisTurn)
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.WAR_WIZARD_NO_MAGIC);

    if (warWizardWaiver(ctx.actor, ctx.cn)) return { waivesAction: true };
}
