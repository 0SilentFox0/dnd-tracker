import { editionOf } from '../edition';
import { ATTACK_SLOT } from '../slots';
import { wfrpState } from '../state';
import { isFrenzied, nearestFoes } from '../traits/frenzy';
import { compelTargets } from '../traits/passions';
import { groupLabel, inGroup } from '../traits/creature-group';
import { warWizardWaiver } from './war-wizard';
import { canonWeaponUse } from './weapon-use';

import { AttackType } from '@/lib/constants/battle';
import { attackKindOf } from '@/lib/utils/battle/kit';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import type { ActionAssertCtx } from '@/lib/utils/rules/systems/types-combat';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

/** Frenzy allows only melee attacks (p184); a failed Hatred test forces attacks onto the hated group (p184) */
export function assertWfrpAction(
    ctx: ActionAssertCtx
): { waivesAction: true } | void {
    const { actor } = ctx;

    if (isFrenzied(actor)) {
        if (ctx.kind === 'cast')
            throw ruleErrorOf('action_rejected', WFRP_ERRORS.FRENZY_NO_CAST);

        if (attackKindOf(ctx.attack.type) !== AttackType.MELEE)
            throw ruleErrorOf('action_rejected', WFRP_ERRORS.FRENZY_MELEE_ONLY);

        const nearest = nearestFoes(ctx.participants, actor, ctx.map);

        if (
            nearest.length > 0 &&
            !ctx.targets.every((t) =>
                nearest.some((n) => n.basicInfo.id === t.basicInfo.id)
            )
        )
            throw ruleErrorOf('invalid_target', WFRP_ERRORS.FRENZY_NEAREST_FOE);

        return;
    }

    if (ctx.kind === 'cast') {
        if (wfrpState(actor).noMagicThisTurn)
            throw ruleErrorOf(
                'action_rejected',
                WFRP_ERRORS.WAR_WIZARD_NO_MAGIC
            );

        return warWizardWaiver(actor, ctx.cn)
            ? { waivesAction: true }
            : undefined;
    }

    if (
        ctx.rules &&
        editionOf(ctx.rules).gearModel === 'canon' &&
        attackKindOf(ctx.attack.type) === AttackType.RANGED &&
        canonWeaponUse(actor, ctx.attack).forbidden
    )
        throw ruleErrorOf('action_rejected', {
            message: WFRP_ERRORS.RANGED_GROUP_FORBIDDEN,
            params: { group: ATTACK_SLOT.read(ctx.attack.system)?.group ?? '' },
        });

    for (const { group, kind } of Object.values(
        wfrpState(actor).compelled ?? {}
    )) {
        if (
            kind !== 'animosity' &&
            compelTargets(ctx.participants, actor, group).length > 0 &&
            !ctx.targets.every((t) => inGroup(t, group))
        )
            throw ruleErrorOf('invalid_target', {
                message: WFRP_ERRORS.HATRED_COMPELLED,
                params: { group: groupLabel(group) },
            });
    }
}
