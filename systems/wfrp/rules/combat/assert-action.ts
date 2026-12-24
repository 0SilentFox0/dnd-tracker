import { editionOf } from '../edition';
import { wfrpExt } from '../extensions';
import { ATTACK_SLOT } from '../slots';
import { canonWeaponUse } from './weapon-use';

import { AttackType } from '@/lib/constants/battle';
import { attackKindOf } from '@/lib/utils/battle/kit';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import type { ActionAssertCtx } from '@/lib/utils/rules/systems/types-combat';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export function assertWfrpAction(
    ctx: ActionAssertCtx
): { waivesAction: true } | void {
    const waived = (wfrpExt(ctx.rules).combat?.assertAction ?? []).map(
        (check) => check(ctx)
    );

    if (
        ctx.kind === 'attack' &&
        ctx.rules &&
        editionOf(ctx.rules).gearModel === 'canon' &&
        attackKindOf(ctx.attack.type) === AttackType.RANGED &&
        canonWeaponUse(ctx.actor, ctx.attack).forbidden
    )
        throw ruleErrorOf('action_rejected', {
            message: WFRP_ERRORS.RANGED_GROUP_FORBIDDEN,
            params: { group: ATTACK_SLOT.read(ctx.attack.system)?.group ?? '' },
        });

    if (waived.some(Boolean)) return { waivesAction: true };
}
