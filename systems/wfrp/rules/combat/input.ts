import { wfrpState } from '../state';

import { REJECT, ruleErrorOf } from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { SystemInputCtx } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { fateLeftOf } from '@/systems/wfrp/rules/combat/crit/fate';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { cannotSpendFortune } from '@/systems/wfrp/rules/percentile/fortune/no-fortune';

export function assertWfrpInput(system: SystemSlot, ctx: SystemInputCtx): void {
    const input = FORTUNE_INPUT.read(system);

    if (!input || input.kind === 'none') return;

    const { actor } = ctx;

    if (ctx.kind === 'cast' && ctx.free)
        throw ruleErrorOf('action_rejected', REJECT.fortuneNotFree);

    const allowed = ctx.kind === 'attack' ? ctx.targetCount === 1 : ctx.tested;

    const isFate = input.kind === 'notFail';

    const left = isFate ? fateLeftOf(actor) : (wfrpState(actor).fortune ?? 0);

    if (!isFate && cannotSpendFortune(actor))
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.NO_FORTUNE);

    const need = input.kind === 'reroll' ? (input.rerolls ?? 1) : 1;

    if (!allowed || left < need)
        throw ruleErrorOf(
            'action_rejected',
            isFate ? WFRP_ERRORS.NO_FATE : WFRP_ERRORS.NO_FORTUNE
        );
}
