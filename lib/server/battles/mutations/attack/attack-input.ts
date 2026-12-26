import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { attackBodyInputSchema } from '@/lib/schemas/battle/battles';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { ammoStatus } from '@/lib/utils/battle/ammo';
import {
    requestedAttack,
    requestedTargetIds,
} from '@/lib/utils/battle/attack-phase/request';
import type { ActorGuardTexts } from '@/lib/utils/battle/common/control';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { attackReachError } from '@/lib/utils/battle/grid';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { assertAttackRolls } from '@/lib/utils/battle/validation/dice-checks';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export const ATTACKER_TEXTS: ActorGuardTexts = {
    missing: REJECT.attackerMissing,
    forbidden: REJECT.attackForbidden,
    inactive: { code: 'action_rejected', message: REJECT.attackerInactive },
};

export type AttackBody = z.infer<typeof attackBodyInputSchema>;

export function assertAmmo(
    attacker: BattleParticipant,
    attack: BattleAttack
): void {
    const ammo = ammoStatus(attacker, attack);

    if (ammo !== 'ok')
        throw ruleErrorOf(
            'action_rejected',
            ammo === 'empty'
                ? API_ERRORS.OUT_OF_AMMO
                : API_ERRORS.WEAPON_RELOADING
        );
}

export function assertAttackInput(
    ctx: BattleMutationContext,
    data: Omit<AttackBody, 'endTurn'>
): void {
    const attacker = findParticipant(ctx.participants, data.attackerId);

    const attack =
        attacker && requestedAttack(attacker, data, ctx.meta.rules);

    // without attacker or attack the attack phase reports the error itself
    if (!attacker || !attack) return;

    assertAmmo(attacker, attack);

    const targetIds = requestedTargetIds(data);

    assertAttackRolls(damageDiceSlots(attacker, attack, ctx.meta.rules), {
        damageRolls: data.damageRolls,
        targetCount: targetIds.length,
    });

    const targets = targetIds.flatMap(
        (id) => findParticipant(ctx.participants, id) ?? []
    );

    const reach = attackReachError(
        ctx.meta.map,
        ctx.participants,
        attacker,
        attack,
        targets,
        ctx.meta.rules
    );

    if (reach) throw ruleErrorOf('action_rejected', reach);
}
