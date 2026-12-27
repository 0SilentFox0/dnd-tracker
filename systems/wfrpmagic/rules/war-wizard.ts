import {
    canPay,
    ruleErrorOf,
    type Ruleset,
    type SpellMagic,
} from '@/lib/utils/battle/kit';
import type { ActionAssertCtx } from '@/lib/utils/rules/systems/types';
import {
    hasMomentum,
    hasTalent,
    WFRP_ERRORS,
} from '@/systems/wfrp/rules/public';
import { spellCnOf } from '@/systems/wfrpmagic/rules/cast-test/targets';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const WAR_WIZARD_MAX_CN = 5;

/** War Wizard: with the Action spent, Momentum buys one more cast of a low-CN spell */
export function warWizardWaiver(
    p: BattleParticipant,
    magic: SpellMagic | undefined,
    rules: Ruleset
): boolean {
    const cn = spellCnOf(magic, rules);

    return (
        cn !== undefined &&
        cn <= WAR_WIZARD_MAX_CN &&
        !canPay(p, { kind: 'main', use: 'spell' }, rules) &&
        hasMomentum(p) &&
        hasTalent(p, 'warWizard') &&
        !magicState(p).noMagicThisTurn
    );
}

export function assertCast(
    ctx: ActionAssertCtx
): { waivesAction: true } | void {
    if (ctx.kind !== 'cast') return;

    if (magicState(ctx.actor).noMagicThisTurn)
        throw ruleErrorOf('action_rejected', WFRP_ERRORS.WAR_WIZARD_NO_MAGIC);

    if (warWizardWaiver(ctx.actor, ctx.magic, ctx.rules))
        return { waivesAction: true };
}
