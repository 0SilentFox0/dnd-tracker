import {
    hasMomentum,
    hasTalent,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import { magicState } from '@/systems/wfrpmagic/rules/state';

import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import type { ActionAssertCtx } from '@/lib/utils/rules/systems/types';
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
    !magicState(p).noMagicThisTurn;

export function assertCast(
    ctx: ActionAssertCtx
): { waivesAction: true } | void {
    if (ctx.kind !== 'cast') return;

    if (magicState(ctx.actor).noMagicThisTurn)
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.WAR_WIZARD_NO_MAGIC);

    if (warWizardWaiver(ctx.actor, ctx.cn)) return { waivesAction: true };
}
